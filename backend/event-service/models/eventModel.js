import { ScanCommand, GetCommand } from "@aws-sdk/lib-dynamodb";
import db from "../config/db.js";

const TableName = process.env.EVENTS_TABLE;

// Get all events
export async function findAllEvents() {
  const events = [];
  let key;
  do {
    const page = await db.send(new ScanCommand({
      TableName, ExclusiveStartKey: key, ConsistentRead: true,
      FilterExpression: "#status = :published AND attribute_not_exists(deletedAt) AND attribute_not_exists(pendingChange)",
      ExpressionAttributeNames: { "#status": "status" },
      ExpressionAttributeValues: { ":published": "PUBLISHED" },
    }));
    events.push(...page.Items);
    key = page.LastEvaluatedKey;
  } while (key);
  return events;
}

// Get one event
export async function findEventById(eventId) {
  const result = await db.send(
    new GetCommand({
      TableName,
      Key: { eventId }, ConsistentRead: true,
    }),
  );

  return result.Item?.pendingChange ? undefined : result.Item;
}
