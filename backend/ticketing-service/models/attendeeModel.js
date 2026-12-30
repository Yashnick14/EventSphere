import { getRequest } from "./qrModel.js";
import { QueryCommand } from "@aws-sdk/lib-dynamodb";
import db from "../config/db.js";

export async function findMine(attendeeId) {
  const records = [];
  let key;
  do {
    const page = await db.send(new QueryCommand({
      TableName: process.env.TICKETS_TABLE,
      IndexName: "attendeeId-index",
      KeyConditionExpression: "attendeeId = :id",
      ExpressionAttributeValues: { ":id": attendeeId },
      ProjectionExpression: "reservationId, eventId, ticketNumber, quantity, ticketStatus, issuedAt, usedAt, batched",
      ExclusiveStartKey: key,
    }));
    records.push(...page.Items);
    key = page.LastEvaluatedKey;
  } while (key);
  const ready = new Set();
  for (const id of new Set(records.filter(t => t.batched).map(t => t.reservationId))) {
    const request = await getRequest(id);
    if (request?.status === "COMPLETED") ready.add(id);
  }
  return records.filter(t => !t.batched || ready.has(t.reservationId));
}
