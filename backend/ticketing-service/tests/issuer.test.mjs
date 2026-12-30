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
  for (const [name, key] of [["TICKETS_TABLE","ticketId"],["RESERVATIONS_TABLE","reservationId"],["TICKET_REQUESTS_TABLE","requestId"],["VALIDATIONS_TABLE","validationId"]]) {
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
  const booking = { reservationId:"r1", eventId:"e1", attendeeId:"a1", quantity:10,
    ticketPrice:2000, currency:"LKR", reservationStatus:"CONFIRMED" };
  const request = { ...booking, requestId:"r1", status:"PENDING" };
  const save = (TableName, Item) => db.send(new PutCommand({TableName, Item}));
  const read = async () => (await db.send(new ScanCommand({TableName:tables[0],ConsistentRead:true}))).Items;
  await save(tables[2],request);
  await save(tables[1],{...booking,paymentStatus:"PENDING"});
  await assert.rejects(issueTickets(request),/HTTP 422/);
  assert.equal((await read()).length,0);
  await save(tables[1],{...booking,paymentStatus:"PAID"});
  const [pending] = (await getPendingRequests()).Items;
  const attempts = await Promise.allSettled([issueTickets(pending), issueTickets(pending)]);
  for (const result of attempts) if (result.reason) console.log(result.reason.message);
  assert.equal(attempts.filter(a=>a.status==="fulfilled").length,1);
  await assert.rejects(issueTickets(request),/HTTP 409/);
  assert.equal((await getPendingRequests()).Count,0);
  const tickets = await read();
  assert.equal(tickets.length,1);
  assert.equal(new Set(tickets.map(t=>t.ticketId)).size,1);
  assert.ok(tickets.every(t=>t.ticketPrice===2000 && t.ticketStatus==="VALID"));

  const { reservationTickets } = await import("../controllers/qrController.js");
  const { previewEntry, checkEntry } = await import("../controllers/validationController.js");
  const { history } = await import("../controllers/historyController.js");
  const { getRequest } = await import("../models/qrModel.js");
  const get = async (fn,req) => {
    const res = { set(){}, status(n){this.code=n;return this}, json(data){this.data=data} };
    await fn(req,res);
    return res;
  };
  const [pass] = tickets;
  assert.equal(pass.quantity,10);
  const issued = await getRequest("r1");
  assert.deepEqual(issued.ticketIds,[pass.ticketId]);
  assert.equal(issued.issuedCount,10);
  assert.equal(issued.status,"COMPLETED");
  const owner = {user:{userId:"a1"},params:{id:"r1"}};
  const codes = (await get(reservationTickets,owner)).data.tickets;
  assert.equal(codes.length,1);
  assert.equal(codes[0].quantity,10);
  assert.match(codes[0].qr,/^data:image\/png/);
  assert.equal((await get(reservationTickets,{...owner,user:{userId:"other"}})).code,404);

  const scan = {body:{qrCode:"eventsphere:v1:"+pass.ticketId,eventId:"e1",quantity:1}};
  const preview = await get(previewEntry,scan);
  assert.equal(preview.data.quantity,10);
  assert.equal(preview.data.approved,false);
  assert.equal((await read())[0].ticketStatus,"VALID");
  const scans = await Promise.all([get(checkEntry,scan),get(checkEntry,scan)]);
  assert.deepEqual(scans.map(s=>s.code).sort(),[200,409]);
  assert.equal(scans.find(s=>s.code===200).data.quantity,10);
  assert.equal((await get(checkEntry,scan)).code,409);
  assert.equal((await get(reservationTickets,owner)).data.tickets[0].qr,null);
  const entries=(await get(history,{})).data;
  assert.equal(entries.length,1);
  assert.equal(entries[0].quantity,10);
  for(const quantity of [1,20]){
    const reservationId="r"+quantity+"extra";
    await save(tables[1],{...booking,reservationId,quantity,paymentStatus:"PAID"});
    const item={...request,requestId:reservationId,reservationId,quantity};
    await save(tables[2],item);
    const result=await issueTickets(item);
    assert.equal(result.length,1);
    assert.equal(result[0].quantity,quantity);
  }
  console.log("PASS: 1, 10, 20 admissions, one QR, ownership, preview, concurrent scans, replay and history");
} finally {
  for (const TableName of tables) await db.send(new DeleteTableCommand({TableName}));
}
