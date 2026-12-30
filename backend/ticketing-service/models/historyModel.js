import { ScanCommand } from "@aws-sdk/lib-dynamodb";
import db from "../config/db.js";

// Local pilot table has no event/date index.
export async function getEntries() {
  const entries = [];
  let key;
  do {
    const page = await db.send(new ScanCommand({
      TableName: process.env.VALIDATIONS_TABLE,
      ProjectionExpression: "validationId, eventId, validatedAt, quantity, #result",
      ExpressionAttributeNames: { "#result": "result" },
      ConsistentRead: true,
      ExclusiveStartKey: key,
    }));
    entries.push(...page.Items);
    key = page.LastEvaluatedKey;
  } while (key);
  return entries;
}
