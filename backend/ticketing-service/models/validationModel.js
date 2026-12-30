import { TransactWriteCommand } from "@aws-sdk/lib-dynamodb";
import db from "../config/db.js";

// Mark ticket as used and record entry
export function recordEntry(ticketId, eventId, validatedAt, quantity) {
  return db.send(
    new TransactWriteCommand({
      TransactItems: [
        {
          Update: {
            TableName: process.env.TICKETS_TABLE,

            Key: { ticketId },

            ConditionExpression: "eventId = :event AND ticketStatus = :valid AND " +
              (quantity === 1 ? "(attribute_not_exists(quantity) OR quantity = :qty)" : "quantity = :qty"),

            UpdateExpression: "SET ticketStatus = :used, usedAt = :now",

            ExpressionAttributeValues: {
              ":event": eventId,
              ":qty": quantity,
              ":valid": "VALID",
              ":used": "USED",
              ":now": validatedAt,
            },
          },
        },

        {
          Put: {
            TableName: process.env.VALIDATIONS_TABLE,

            Item: {
              validationId: ticketId,
              ticketId,
              eventId,
              validatedAt,
              quantity,
              result: "APPROVED",
            },

            ConditionExpression: "attribute_not_exists(validationId)",
          },
        },
      ],
    }),
  );
}
