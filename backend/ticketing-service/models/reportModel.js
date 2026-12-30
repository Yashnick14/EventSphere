import { ScanCommand } from "@aws-sdk/lib-dynamodb";
import db from "../config/db.js";

// Local pilot tables have no eventId index. Only read reporting fields.
async function readRows(TableName, fields, ids) {
  const rows = [];
  let key;
  do {
    const page = await db.send(new ScanCommand({
      TableName, ExclusiveStartKey: key, ConsistentRead: true,
      ProjectionExpression: fields.map((_, i) => "#f" + i).join(", "),
      ExpressionAttributeNames: Object.fromEntries(fields.map((name, i) => ["#f" + i, name])),
    }));
    for (const row of page.Items) {
      if (ids.has(row.eventId)) rows.push(row);
    }
    key = page.LastEvaluatedKey;
  } while (key);
  return rows;
}


export function summarise(ids, tickets, entries) {
  const stats = new Map([...ids].map(eventId => [eventId, {eventId, valid:0, checkedIn:0}]));
  for (const ticket of tickets) {
    const row = stats.get(ticket.eventId);
    if (row && ticket.ticketStatus === "VALID") row.valid += ticket.quantity ?? 1;
  }
  const seen = new Set();
  for (const entry of entries) {
    const row = stats.get(entry.eventId);
    if (row && entry.result === "APPROVED" && entry.ticketId && !seen.has(entry.ticketId)) {
      row.checkedIn += entry.quantity ?? 1;
      seen.add(entry.ticketId);
    }
  }
  return [...stats.values()];
}

export async function readReport(ids) {
  const [tickets, entries] = await Promise.all([
    readRows(process.env.TICKETS_TABLE, ["eventId","ticketStatus","quantity"],ids),
    readRows(process.env.VALIDATIONS_TABLE, ["eventId","result","ticketId","quantity"],ids),
  ]);
  return summarise(ids, tickets, entries);
}
