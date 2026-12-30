import { QueryCommand } from "@aws-sdk/lib-dynamodb";
import db from "../config/db.js";

export async function findMine(attendeeId) {
  const records = [];
  let key;
  do {
    const page = await db.send(new QueryCommand({
      TableName: process.env.RESERVATIONS_TABLE,
      IndexName: "attendeeId-index",
      KeyConditionExpression: "attendeeId = :id",
      ExpressionAttributeValues: { ":id": attendeeId },
      ProjectionExpression: "reservationId, eventId, quantity, ticketPrice, currency, totalAmount, createdAt, expiresAt, paymentStatus, reservationStatus",
      ExclusiveStartKey: key,
    }));
    records.push(...page.Items);
    key = page.LastEvaluatedKey;
  } while (key);
  return records;
}
