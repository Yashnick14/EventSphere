import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { CreateTableCommand, DeleteTableCommand } from "@aws-sdk/client-dynamodb";
import { PutCommand, ScanCommand } from "@aws-sdk/lib-dynamodb";
import db from "../config/db.js";

if (!/^http:\/\/(127\.0\.0\.1|localhost):8000\/?$/.test(process.env.DYNAMODB_ENDPOINT)) {
  throw new Error("Test requires DynamoDB Local");
}
const prefix = "IssuerTest-" + randomUUID();
const tables = [];
try {
  for (const [name, key] of [["TICKETS_TABLE","ticketId"],["RESERVATIONS_TABLE","reservationId"],["TICKET_REQUESTS_TABLE","requestId"]]) {
    const TableName = prefix + key;
    await db.send(new CreateTableCommand({
      TableName, BillingMode: "PAY_PER_REQUEST",
      KeySchema: [{AttributeName:key, KeyType:"HASH"}],
      AttributeDefinitions: [{AttributeName:key, AttributeType:"S"}],
    }));
    tables.push(TableName);
    process.env[name] = TableName;
  }
  await import("./issuanceFixture.mjs");
  const { issueTickets } = await import("../services/ticketService.js");
  const { getPendingRequests } = await import("../models/ticketModel.js");
  const booking = { reservationId:"r1", eventId:"e1", attendeeId:"a1", quantity:2,
    ticketPrice:2000, currency:"LKR", reservationStatus:"CONFIRMED" };
  const request = { ...booking, requestId:"r1", status:"PENDING" };
  const save = (TableName, Item) => db.send(new PutCommand({TableName, Item}));
  const read = async () => (await db.send(new ScanCommand({TableName:tables[0],ConsistentRead:true}))).Items;

  const { issueBatch, handleFailure } = await import("../services/ticketService.js");
  const { getRequest } = await import("../models/qrModel.js");
  const { validateTicket } = await import("../services/validationService.js");
  const bulk = { ...request, quantity:100 };
  await save(tables[2],bulk);
  await save(tables[1],{...booking,quantity:100,paymentStatus:"PAID"});
  const first = await issueBatch(bulk);
  assert.equal(first.length,50);
  const halfway = await getRequest("r1");
  assert.equal(halfway.issuedCount,50);
  assert.equal(halfway.status,"PENDING");
  assert.equal((await validateTicket("eventsphere:v1:"+first[0].ticketId,"e1"))[0],409);
  await assert.rejects(issueBatch(bulk));
  const attempts = await Promise.allSettled([issueTickets(halfway),issueTickets(halfway)]);
  assert.equal(attempts.filter(a=>a.status==="fulfilled").length,1);
  const result = await getRequest("r1");
  assert.equal(result.status,"COMPLETED");
  assert.equal(new Set(result.ticketIds).size,100);
  const tickets = await read();
  assert.equal(tickets.length,100);
  assert.equal(new Set(tickets.map(t=>t.ticketNumber)).size,100);
  const retry = { ...request, requestId:"r2",reservationId:"r2" };
  await save(tables[2],retry);
  for (let i=0;i<4;i++) {
    await handleFailure(await getRequest("r2"),new Error("simulated outage"));
    assert.equal((await getPendingRequests()).Count,0);
  }
  assert.equal((await getRequest("r2")).status,"FAILED");
  console.log("PASS: partial scan blocked, resume, concurrent replay, 100 tickets, bounded retries");
} finally {
  for (const TableName of tables) await db.send(new DeleteTableCommand({TableName}));
}
