import {issuance} from "../services/issuanceClient.js";
import { GetCommand } from "@aws-sdk/lib-dynamodb";
import db from "../config/db.js";

async function read(TableName, Key) {
  const result = await db.send(new GetCommand({ TableName, Key, ConsistentRead: true }));
  return result.Item;
}

export async function getRequest(id) {
  const {request} = await issuance("lookup",{id});
  return request;
}

export function getTicket(ticketId) {
  return read(process.env.TICKETS_TABLE, { ticketId });
}
