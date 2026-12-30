import { getPaymentQuote, createOrder } from "../controllers/paymentController.js";
import db from "../config/db.js";
import {
  CreateTableCommand,
  DeleteTableCommand,
} from "@aws-sdk/client-dynamodb";
import { PutCommand, ScanCommand } from "@aws-sdk/lib-dynamodb";
import assert from "node:assert/strict";
import { verifyOrder } from "../controllers/captureController.js";
import {
  findReservation,
  releaseReservation,
} from "../models/reservationModel.js";
if (process.env.DYNAMODB_ENDPOINT !== "http://127.0.0.1:8000") throw Error();
const r = (process.env.RESERVATIONS_TABLE = "TestBooking" + Date.now()),
  q = (process.env.TICKET_REQUESTS_TABLE = "TestQueue" + Date.now()),
  created = [];
try {
  for (const [TableName, AttributeName] of [
    [q, "requestId"],
    [r, "reservationId"],
  ]) {
    await db.send(
      new CreateTableCommand({
        TableName,
        AttributeDefinitions: [{ AttributeName, AttributeType: "S" }],
        KeySchema: [{ AttributeName, KeyType: "HASH" }],
        BillingMode: "PAY_PER_REQUEST",
      }),
    );
    created.push(TableName);
  }
  const b = {
    reservationId: "r1",
    paymentStatus: "PENDING",
    reservationStatus: "PENDING",
    attendeeId: "guest",
    eventId: "evt",
    quantity: 1,
    ticketPrice: 3500,
    currency: "LKR",
    totalAmount: 3500,
    paypalQuote: { amountLKR: 3500, amountUSD: "10.51", currency: "USD" },
    paypalOrderId: "ORDER1",
    expiresAt: new Date(Date.now() + 600000).toISOString(),
  };
  const put = async (booking) =>
    db.send(new PutCommand({ TableName: r, Item: booking }));
  const amount = { value: "10.51", currency_code: "USD" };
  const order = {
    id: "ORDER1",
    intent: "CAPTURE",
    status: "APPROVED",
    purchase_units: [{ custom_id: "r1", amount }],
  };
  let calls = 0;
  const fake = {
    get: async () => ({ data: order }),
    post: async () => {
      calls++;
      throw Error("lost response");
    },
  };
  async function run(orderId = "ORDER1") {
    let code = 200;
    await verifyOrder(
      {
        params: { id: "r1" },
        body: { orderId },
        user: { userId: b.attendeeId },
      },
      {
        status(n) {
          code = n;
          return this;
        },
        json() {},
      },
      async () => fake,
    );
    return code;
  }
  await put({ ...b, quantity: 21 });
  for (const handler of [getPaymentQuote, createOrder]) {
    let status;
    await handler({ params: {id:"r1"}, user: {userId:b.attendeeId} },
      { status(n){ status=n; return this; }, json(){} });
    assert.equal(status,409);
  }
  assert.equal(await run(),409);
  assert.equal(calls,0);
  console.log("PASS: 21 blocked before quote, order and capture");
  await put({ ...b, expiresAt: new Date(0).toISOString() });
  assert.equal(await run(), 409);
  await put(b);
  assert.equal(await run("other"), 409);
  amount.value = "99.00";
  assert.equal(await run(), 409);
  amount.value = "10.51";
  assert.equal(await run(), 202);
  const held = await findReservation("r1");
  assert.equal(held.paymentStatus, "PROCESSING");
  await put({ ...held, expiresAt: new Date(0).toISOString() });
  const capacity = (process.env.CAPACITY_TABLE = "TestCapacity" + Date.now());
  await db.send(
    new CreateTableCommand({
      TableName: capacity,
      AttributeDefinitions: [{ AttributeName: "eventId", AttributeType: "S" }],
      KeySchema: [{ AttributeName: "eventId", KeyType: "HASH" }],
      BillingMode: "PAY_PER_REQUEST",
    }),
  );
  created.push(capacity);
  await db.send(
    new PutCommand({
      TableName: capacity,
      Item: { eventId: "evt", remainingCapacity: 3 },
    }),
  );
  await assert.rejects(releaseReservation(held, true));
  order.status = "COMPLETED";
  order.purchase_units[0].payments = {
    captures: [{ status: "COMPLETED", amount, id: "C1" }],
  };
  assert.equal(await run(), 200);
  assert.equal(await run(), 200);
  assert.equal(calls, 1);
  assert.equal((await findReservation("r1")).paymentStatus, "PAID");
  assert.equal(
    (await db.send(new ScanCommand({ TableName: q, ConsistentRead: true })))
      .Count,
    1,
  );
  console.log(
    "PASS expired, wrong order, amount mismatch, timeout, recovery, replay, one ticket request",
  );
} finally {
  for (const TableName of created)
    await db.send(new DeleteTableCommand({ TableName }));
}
