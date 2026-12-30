import { correlationId, logEvent } from "../services/observability.js";
import {
  TransactWriteCommand,
  GetCommand,
  ScanCommand,
  UpdateCommand,
} from "@aws-sdk/lib-dynamodb";

import db from "../config/db.js";

// Find an existing reservation
export async function findReservation(reservationId) {
  const result = await db.send(
    new GetCommand({
      TableName: process.env.RESERVATIONS_TABLE,
      Key: { reservationId },
      ConsistentRead: true,
    }),
  );

  return result.Item;
}

// Create reservation and reduce capacity
export async function saveReservation(reservation, revision) {
  await db.send(
    new TransactWriteCommand({
      TransactItems: [
        {
          Update: {
            TableName: process.env.CAPACITY_TABLE,

            Key: {
              eventId: reservation.eventId,
            },

            UpdateExpression:
              "SET remainingCapacity = remainingCapacity - :qty",

            ConditionExpression: "remainingCapacity >= :qty AND (attribute_not_exists(policyRevision) OR (policyRevision = :revision AND saleState = :published))",

            ExpressionAttributeValues: {
              ":qty": reservation.quantity, ":revision":revision ?? 0, ":published":"PUBLISHED",
            },
          },
        },

        {
          Put: {
            TableName: process.env.RESERVATIONS_TABLE,
            Item: reservation,

            ConditionExpression: "attribute_not_exists(reservationId)",
          },
        },
      ],
    }),
  );
}

// Release capacity exactly once for a pending hold.
export async function releaseReservation(reservation, expired = false) {
  const now = new Date().toISOString();
  const timeField = expired ? "expiredAt" : "cancelledAt";
  const deadlineCheck = expired ? " AND expiresAt <= :now" : "";
  await db.send(
    new TransactWriteCommand({
      TransactItems: [
        {
          Update: {
            TableName: process.env.RESERVATIONS_TABLE,

            Key: {
              reservationId: reservation.reservationId,
            },

            UpdateExpression: `SET reservationStatus = :status, ${timeField} = :now`,

            ConditionExpression:
              "reservationStatus = :pending AND paymentStatus = :pending AND attendeeId = :owner" +
              deadlineCheck,

            ExpressionAttributeValues: {
              ":pending": "PENDING",
              ":status": expired ? "EXPIRED" : "CANCELLED",
              ":now": now,
              ":owner": reservation.attendeeId,
            },
          },
        },

        {
          Update: {
            TableName: process.env.CAPACITY_TABLE,

            Key: {
              eventId: reservation.eventId,
            },

            UpdateExpression:
              "SET remainingCapacity = remainingCapacity + :qty",

            ConditionExpression: "attribute_exists(remainingCapacity)",

            ExpressionAttributeValues: {
              ":qty": reservation.quantity,
            },
          },
        },
      ],
    }),
  );
}

// Scan in pages for the small local pilot.
export async function findExpiredHolds(key) {
  return db.send(
    new ScanCommand({
      TableName: process.env.RESERVATIONS_TABLE,
      ExclusiveStartKey: key,
      FilterExpression:
        "reservationStatus = :pending AND paymentStatus = :pending AND expiresAt <= :now",
      ExpressionAttributeValues: {
        ":pending": "PENDING",
        ":now": new Date().toISOString(),
      },
    }),
  );
}

// Confirm reservation and request ticket generation
export async function confirmReservation(booking, paymentReference) {
  const trace = booking.correlationId || correlationId();
  const now = new Date().toISOString();

  await db.send(
    new TransactWriteCommand({
      TransactItems: [
        {
          Update: {
            TableName: process.env.RESERVATIONS_TABLE,

            Key: {
              reservationId: booking.reservationId,
            },

            UpdateExpression:
              "SET reservationStatus = :confirmed, paymentStatus = :paid, paymentReference = :ref, confirmedAt = :now",

            ConditionExpression:
              "reservationStatus = :pending AND paymentStatus = :processing AND paypalOrderId = :order",

            ExpressionAttributeValues: {
              ":pending": "PENDING",
              ":processing": "PROCESSING",
              ":order": booking.paypalOrderId,
              ":confirmed": "CONFIRMED",
              ":paid": "PAID",
              ":ref": paymentReference,
              ":now": now,
            },
          },
        },

        {
          Put: {
            TableName: process.env.TICKET_REQUESTS_TABLE,

            Item: {
              requestId: booking.reservationId,
              correlationId: trace,
              reservationId: booking.reservationId,
              eventId: booking.eventId,
              attendeeId: booking.attendeeId,
              quantity: booking.quantity,
              ticketPrice: booking.ticketPrice,
              currency: booking.currency,
              status: "PENDING",
              createdAt: now,
            },

            ConditionExpression: "attribute_not_exists(requestId)",
          },
        },
      ],
    }),
  );
  logEvent("payment_confirmed_ticket_requested","info",{correlationId:trace,quantity:booking.quantity});
}

// Save PayPal payment amount
export async function savePaymentQuote(booking, quote) {
  const result = await db.send(
    new UpdateCommand({
      TableName: process.env.RESERVATIONS_TABLE,

      Key: {
        reservationId: booking.reservationId,
      },

      UpdateExpression: "SET paypalQuote = if_not_exists(paypalQuote, :quote)",

      ConditionExpression:
        "reservationStatus = :pending AND paymentStatus = :pending AND expiresAt > :now AND attendeeId = :owner AND totalAmount = :total AND currency = :lkr",

      ExpressionAttributeValues: {
        ":pending": "PENDING",
        ":now": new Date().toISOString(),
        ":owner": booking.attendeeId,
        ":total": booking.totalAmount,
        ":lkr": "LKR",
        ":quote": quote,
      },

      ReturnValues: "ALL_NEW",
    }),
  );

  return result.Attributes.paypalQuote;
}

// Save PayPal order ID
export async function savePayPalOrder(reservationId, orderId) {
  await db.send(
    new UpdateCommand({
      TableName: process.env.RESERVATIONS_TABLE,

      Key: {
        reservationId,
      },

      UpdateExpression: "SET paypalOrderId = :orderId",

      ConditionExpression:
        "reservationStatus = :pending AND paymentStatus = :pending AND expiresAt > :now AND (attribute_not_exists(paypalOrderId) OR paypalOrderId = :orderId)",

      ExpressionAttributeValues: {
        ":orderId": orderId,
        ":pending": "PENDING",
        ":now": new Date().toISOString(),
      },
    }),
  );
}

// The expiry worker and cancellation route only release PENDING payments.
export async function changePaymentState(booking, start) {
  const condition = "reservationStatus = :pending AND paypalOrderId = :order";
  const values = {
    ":pending": "PENDING",
    ":processing": "PROCESSING",
    ":order": booking.paypalOrderId,
    ":now": new Date().toISOString(),
  };

  await db.send(
    new UpdateCommand({
      TableName: process.env.RESERVATIONS_TABLE,
      Key: { reservationId: booking.reservationId },
      UpdateExpression: start
        ? "SET paymentStatus = :processing, processingAt = :now"
        : "SET paymentStatus = :pending, paymentFailedAt = :now REMOVE paypalOrderId",
      ConditionExpression:
        condition +
        (start
          ? " AND paymentStatus = :pending AND expiresAt > :now"
          : " AND paymentStatus = :processing"),
      ExpressionAttributeValues: values,
    }),
  );
}

// Find payments pending verification for over one minute
export async function findProcessingPayments(key) {
  const cutoff = new Date(Date.now() - 60000).toISOString();

  return db.send(
    new ScanCommand({
      TableName: process.env.RESERVATIONS_TABLE,
      ExclusiveStartKey: key,

      FilterExpression:
        "reservationStatus = :pending AND paymentStatus = :processing AND processingAt <= :cutoff",

      ExpressionAttributeValues: {
        ":pending": "PENDING",
        ":processing": "PROCESSING",
        ":cutoff": cutoff,
      },
    }),
  );
}
