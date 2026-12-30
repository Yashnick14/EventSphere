import {TransactWriteCommand} from "@aws-sdk/lib-dynamodb";
import db from "../config/db.js";
import {issuance} from "../services/issuanceClient.js";
import {getTicket} from "./qrModel.js";

function position(job) {
  return {id:job.requestId,offset:job.issuedCount ?? 0,retries:job.retryCount ?? 0};
}

export async function getPendingRequests(cursor) {
  const page = await issuance("pending",{cursor});
  if (!Array.isArray(page?.Items)) throw new Error("Missing request list");
  return page;
}

export async function saveTickets(request, items) {
  const pos = position(request);
  const {ids,job} = await issuance("allocate",pos);
  const fields = ["reservationId","attendeeId","eventId","quantity","ticketPrice","currency"];
  if (!Array.isArray(ids) || ids.length!==items.length ||
      fields.some(field=>job[field]!==request[field])) throw new RangeError("Mismatched allocation");
  items.forEach((item,i)=>{item.ticketId=ids[i];});
  try {
    await db.send(new TransactWriteCommand({
      TransactItems:items.map(Item=>({Put:{
        TableName:process.env.TICKETS_TABLE,Item,ConditionExpression:"attribute_not_exists(ticketId)",
      }})),
    }));
  } catch (error) {
    // A previous write may have committed before the acknowledgement was lost.
    if (error.name!=="TransactionCanceledException") throw error;
    for (const item of items) {
      const stored = await getTicket(item.ticketId);
      if (!stored || [...fields,"ticketNumber"].some(k=>stored[k]!==item[k])) throw error;
      Object.assign(item,stored);
    }
  }
  await issuance("complete",{...pos,ids});
}

export async function recordFailure(request,reason,delay) {
  try {
    await issuance("failed",{...position(request),reason:delay ? "temporary" : "invalid"});
    return true;
  } catch (error) {
    if (error.response?.status===409) return false;
    throw error;
  }
}

export async function retryFailedRequest(id) {
  try { await issuance("retry",{id}); }
  catch(error) {
    if ([404,409].includes(error.response?.status)) error.name="ConditionalCheckFailedException";
    throw error;
  }
}
