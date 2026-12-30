import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import express from "express";
import { CreateTableCommand, DeleteTableCommand } from "@aws-sdk/client-dynamodb";
import { once } from "node:events";
import db from "../config/db.js";

assert.match(process.env.DYNAMODB_ENDPOINT || "", /^http:\/\/(localhost|127\.0\.0\.1):8000\/?$/);
const tables = [];
const app = express();
app.use(express.json());
const server = app.listen(0, "127.0.0.1");
await once(server,"listening");
try {
  for (const env of ["EVENTS_TABLE","CAPACITY_TABLE","RESERVATIONS_TABLE"]) {
    const name = "OrgTest-" + randomUUID();
    const key = env === "RESERVATIONS_TABLE" ? "reservationId" : "eventId";
    const schema = { TableName:name, BillingMode:"PAY_PER_REQUEST",
      KeySchema:[{AttributeName:key,KeyType:"HASH"}],
      AttributeDefinitions:[{AttributeName:key,AttributeType:"S"}] };
    if (env === "EVENTS_TABLE") {
      schema.AttributeDefinitions.push({AttributeName:"organiserId",AttributeType:"S"});
      schema.GlobalSecondaryIndexes = [{IndexName:"organiserId-index",KeySchema:[{AttributeName:"organiserId",KeyType:"HASH"}],Projection:{ProjectionType:"ALL"}}];
    }
    await db.send(new CreateTableCommand(schema));
    tables.push(name);
    process.env[env] = name;
  }
  process.env.CAPACITY_WRITE_KEY=randomUUID();
  process.env.RESERVATION_SERVICE_URL="http://127.0.0.1:"+server.address().port;
  app.use("/internal/v1",(await import("../../reservation-service/routes/internalRoutes.js")).default);
  app.use("/api/v1/capacity",(await import("../../reservation-service/routes/capacityRoutes.js")).default);
  const {manage}=await import("../controllers/organiserController.js");
  function asTestUser(req,res,next){req.user={userId:process.env.LOCAL_ORGANISER_ID || "test-owner"};next();}
  app.all("/manage",asTestUser,manage);
  app.all("/manage/:id",asTestUser,manage);
  app.use("/public",(await import("../routes/eventRoutes.js")).default);
  const {saveReservation} = await import("../../reservation-service/models/reservationModel.js");
  async function call(url, method="GET", body, expected=200) {
    const result = await fetch("http://127.0.0.1:"+server.address().port+url,{
      method,headers:{"Content-Type":"application/json","X-EventSphere-Preview":"organiser"},
      body:JSON.stringify(body)
    });
    const data=result.status === 204 ? null : await result.json();
    assert.equal(result.status,expected,JSON.stringify(data));
    return data;
  }
  const form={requestId:randomUUID(),title:"Test",description:"Local test",venue:"Kandy",eventDate:"2099-01-01",eventTime:"19:00",category:"Music",ticketPrice:500,totalCapacity:5};
  await call("/manage","POST",{...form,totalCapacity:-1},400);
  const {eventId}=await call("/manage","POST",form,201);
  const update=(action,revision,changes={},status=200)=>call("/manage/"+eventId,"PATCH",{action,revision,...changes},status);
  assert.equal((await call("/public")).length,0);
  await call("/public/"+eventId,"GET",undefined,404);
  await update("edit",1,{...form,title:"Revised"});
  await update("publish",2);
  assert.equal((await call("/public"))[0].title,"Revised");
  await update("cancel",2,{},409);
  const reservation={eventId,quantity:2,ticketPrice:500,reservationId:randomUUID()};
  await saveReservation(reservation,3);
  await update("capacity",3,{previousCapacity:5,capacityVersion:0,totalCapacity:1},409);
  await update("cancel",3,{},409);
  await update("capacity",4,{previousCapacity:5,capacityVersion:0,totalCapacity:8});
  assert.equal((await call("/manage"))[0].remainingCapacity,6);
  process.env.LOCAL_ORGANISER_ID="different";
  await update("capacity",4,{totalCapacity:8},404);
  const second=await call("/manage","POST",{...form,requestId:randomUUID()},201);
  const path="/manage/"+second.eventId;
  await call(path,"DELETE",{revision:1},409);
  await call(path,"PATCH",{action:"publish",revision:1});
  await call(path,"DELETE",{revision:2},409);
  await call(path,"PATCH",{action:"cancel",revision:2});
  await assert.rejects(saveReservation({...reservation,eventId:second.eventId,reservationId:randomUUID()},2),{name:"TransactionCanceledException"});
  assert.equal((await call("/public")).length,1);
  await call(path,"DELETE",{revision:2},409);
  await call("/manage/"+eventId,"DELETE",{revision:4},404);
  await call(path,"DELETE",{revision:3},204);
  assert.equal((await call("/manage")).length,0);
  await call(path,"DELETE",{revision:4},404);
  await call("/public/"+second.eventId,"GET",undefined,404);
  console.log("PASS: cancelled-only deletion, owner checks, stale and repeated delete, hidden listings");
  console.log("PASS: drafts, edits, publishing, stale changes, owner checks, capacity, cancellation and late booking");
} finally {
  server.close();
  for(const TableName of tables) await db.send(new DeleteTableCommand({TableName}));
}
