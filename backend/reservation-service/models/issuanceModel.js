import {randomUUID} from "node:crypto";
import {findReservation} from "./reservationModel.js";
import {
  UpdateCommand,
  ScanCommand,
  GetCommand,
  TransactWriteCommand,
} from "@aws-sdk/lib-dynamodb";
import db from "../config/db.js";

const requests =
  process.env.TICKET_REQUESTS_TABLE || "EventSphere-TicketRequests";
const reservations =
  process.env.RESERVATIONS_TABLE || "EventSphere-Reservations";


export async function getPendingRequests(startKey) {
  return db.send(
    new ScanCommand({
      TableName: requests,
      ExclusiveStartKey: startKey,
      FilterExpression:
        "#status = :pending AND (attribute_not_exists(nextRetryAt) OR nextRetryAt <= :now)",
      ExpressionAttributeNames: { "#status": "status" },
      ExpressionAttributeValues: { ":pending": "PENDING", ":now": Date.now() },
      ConsistentRead: true,
    }),
  );
}

export async function acknowledge(request, items) {
  const match =
    "eventId = :event AND attendeeId = :owner AND quantity = :qty AND ticketPrice = :price AND currency = :currency";
  const values = {
    ":event": request.eventId,
    ":owner": request.attendeeId,
    ":qty": request.quantity,
    ":price": request.ticketPrice,
    ":currency": request.currency,
  };

  // A stale worker cannot commit a batch twice, even after a timeout.
  const ids = [
    ...(request.ticketIds ?? []),
    ...items.map((item) => item.ticketId),
  ];
  // issuedCount counts admissions, while ticketIds identifies the QR passes.
  const count =
    (request.issuedCount ?? 0) +
    items.reduce((n, item) => n + (item.quantity ?? 1), 0);
  const finished = count === request.quantity;
  return db.send(
    new TransactWriteCommand({
      TransactItems: [
        {
          ConditionCheck: {
            TableName: reservations,
            Key: { reservationId: request.reservationId },
            ConditionExpression:
              match +
              " AND reservationStatus = :confirmed AND paymentStatus = :paid",
            ExpressionAttributeValues: {
              ...values,
              ":confirmed": "CONFIRMED",
              ":paid": "PAID",
            },
          },
        },
        {
          Update: {
            TableName: requests,
            Key: { requestId: request.requestId },
            ConditionExpression:
              match + " AND reservationId = :id AND allocatedIds = :allocated AND " + currentProgress,
            UpdateExpression:
              "SET #status = :done, issuedCount = :count, ticketIds = :ids, updatedAt = :now" +
              (finished ? ", issuedAt = :now" : "") +
              " REMOVE retryCount, nextRetryAt, lastError, allocatedIds",
            ExpressionAttributeNames: { "#status": "status" },
            ExpressionAttributeValues: {
              ...values,
              ...progress(request),
              ":id": request.reservationId, ":allocated":request.allocatedIds,
              ":done": finished ? "COMPLETED" : "PENDING",
              ":now": items[0].issuedAt,
              ":ids": ids,
              ":count": count,
            },
          },
        },
      ],
    }),
  );
}

const currentProgress =
  "#status = :pending AND " +
  "(issuedCount = :previous OR (attribute_not_exists(issuedCount) AND :previous = :zero)) AND " +
  "(retryCount = :retry OR (attribute_not_exists(retryCount) AND :retry = :zero))";

function progress(request) {
  return {
    ":pending": "PENDING",
    ":previous": request.issuedCount ?? 0,
    ":retry": request.retryCount ?? 0,
    ":zero": 0,
  };
}

export async function recordFailure(request, reason, delay) {
  try {
    await db.send(
      new UpdateCommand({
        TableName: requests,
        Key: { requestId: request.requestId },
        ConditionExpression: currentProgress,
        UpdateExpression:
          "SET #status = :state, lastError = :reason, updatedAt = :now" +
          (delay
            ? ", retryCount = :count, nextRetryAt = :due"
            : " REMOVE nextRetryAt"),
        ExpressionAttributeNames: { "#status": "status" },
        ExpressionAttributeValues: {
          ...progress(request),
          ":state": delay ? "PENDING" : "FAILED",
          ":reason": reason,
          ":now": new Date().toISOString(),
          ...(delay
            ? {
                ":count": (request.retryCount ?? 0) + 1,
                ":due": Date.now() + delay,
              }
            : {}),
        },
      }),
    );
    return true;
  } catch (error) {
    if (error.name === "ConditionalCheckFailedException") return false;
    throw error;
  }
}

// Retry a failed ticket request
export async function retryFailedRequest(requestId) {
  return db.send(
    new UpdateCommand({
      TableName: requests,

      Key: { requestId },

      ConditionExpression: "#status = :failed",

      UpdateExpression:
        "SET #status = :pending, retryCount = :zero, updatedAt = :now REMOVE nextRetryAt",

      ExpressionAttributeNames: {
        "#status": "status",
      },

      ExpressionAttributeValues: {
        ":failed": "FAILED",
        ":pending": "PENDING",
        ":zero": 0,
        ":now": new Date().toISOString(),
      },
    }),
  );
}

export async function lookup(requestId) {
  return (await db.send(new GetCommand({
    TableName:requests, Key:{requestId}, ConsistentRead:true,
  }))).Item;
}

// Reserve random QR identifiers once. Retries always receive the same batch.
export async function allocate(request) {
  const booking = await findReservation(request.requestId);
  const fields = ["reservationId","eventId","attendeeId","quantity","currency","ticketPrice"];
  if (booking?.paymentStatus !== "PAID" || booking.reservationStatus !== "CONFIRMED" ||
      fields.some(field=>booking[field] !== request[field])) return null;
  if (request.allocatedIds) return request.allocatedIds;
  const count = request.quantity <= 20 ? 1 : Math.min(50, request.quantity - (request.issuedCount ?? 0));
  const ids = Array.from({length:count},()=>randomUUID());
  await db.send(new UpdateCommand({
    TableName:requests, Key:{requestId:request.requestId},
    UpdateExpression:"SET allocatedIds = :ids",
    ConditionExpression:currentProgress + " AND attribute_not_exists(allocatedIds)",
    ExpressionAttributeNames:{"#status":"status"},
    ExpressionAttributeValues:{...progress(request), ":ids":ids},
  }));
  return ids;
}
