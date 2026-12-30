import express from "express";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { CreateTableCommand, DeleteTableCommand } from "@aws-sdk/client-dynamodb";
import { PutCommand, ScanCommand } from "@aws-sdk/lib-dynamodb";
import db from "../config/db.js";
import router from "../routes/validationRoutes.js";
if(!/^http:\/\/(127\.0\.0\.1|localhost):8000\/?$/.test(process.env.DYNAMODB_ENDPOINT))throw Error("Local only");
const app=express();
app.use(express.json());
app.use("/api/v1/validations",router);
const server=app.listen(0,"127.0.0.1");
const tables=[];
try{
 for(const [key,env] of [["ticketId","TICKETS_TABLE"],["validationId","VALIDATIONS_TABLE"]]){
 const TableName="ScanTest-"+randomUUID();
 await db.send(new CreateTableCommand({TableName,BillingMode:"PAY_PER_REQUEST",KeySchema:[{AttributeName:key,KeyType:"HASH"}],AttributeDefinitions:[{AttributeName:key,AttributeType:"S"}]}));
 tables.push(TableName);process.env[env]=TableName;
 }
 const ticketId=randomUUID();
 const qr="eventsphere:v1:"+ticketId;
 async function scan(qrCode=qr,eventId="EVT002"){
 const res=await fetch("http://127.0.0.1:"+server.address().port+"/api/v1/validations/scan",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({qrCode,eventId})});
 const data=await res.json();assert.equal(data.approved,res.status===200);return res.status;
 }
 assert.equal(await scan("broken"),400);
 assert.equal(await scan(),404);
 await db.send(new PutCommand({TableName:tables[0],Item:{ticketId,eventId:"EVT002",ticketStatus:"VALID"}}));
 assert.equal(await scan(qr,"EVT001"),409);
 assert.deepEqual((await Promise.all([scan(),scan()])).sort(),[200,409]);
 assert.equal(await scan(),409);
 assert.equal((await db.send(new ScanCommand({TableName:tables[1],ConsistentRead:true}))).Count,1);
 console.log("PASS: malformed, missing, wrong event, concurrent scans, replay, one entry");
}finally{
 server.close();
 for(const TableName of tables)await db.send(new DeleteTableCommand({TableName}));
}
