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


export function summarise(ids, bookings, now = Date.now()) {
  const stats = new Map([...ids].map(eventId => [eventId, {eventId, sold:0, held:0, revenue:0}]));
  for (const booking of bookings) {
    const row = stats.get(booking.eventId);
    if (!row) continue;
    if (booking.reservationStatus === "CONFIRMED" && booking.paymentStatus === "PAID") {
      row.sold += booking.quantity;
      if (booking.currency === "LKR") row.revenue += booking.totalAmount;
    } else if (booking.reservationStatus === "PENDING" &&
      (booking.paymentStatus === "PROCESSING" || Date.parse(booking.expiresAt) > now)) {
      row.held += booking.quantity;
    }
  }
  return [...stats.values()];
}

export async function readReport(ids) {
  const bookings = await readRows(process.env.RESERVATIONS_TABLE,
    ["eventId","reservationStatus","paymentStatus","quantity","totalAmount","currency","expiresAt"], ids);
  return summarise(ids, bookings);
}
