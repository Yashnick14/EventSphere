import assert from "node:assert/strict";
import {EventEmitter} from "node:events";
import {randomUUID} from "node:crypto";
import axios from "axios";
import {traceRequest, logEvent, correlationId, resumeTrace, withTrace, markRoute} from "../services/observability.js";
import db from "../config/db.js";
import {confirmReservation} from "../models/reservationModel.js";

const secret = "private-example-credential";
const saved = process.stdout.write;
const lines=[];
process.stdout.write = text => { lines.push(JSON.parse(text)); return true; };
process.env.EVENT_SERVICE_URL="http://localhost:5001";
let savedJob;
db.send=async command=>{
  savedJob=command.input.TransactItems.find(t=>t.Put).Put.Item;
};
try {
  const id=randomUUID();
  const res=new EventEmitter();
  res.statusCode=201;
  res.setHeader=(name,value)=>{res.trace=value};
  const req={method:"POST", get:()=>secret, url:"/account/"+secret,route:{path:"/:id"}};
  await new Promise((resolve,reject)=>traceRequest(req,res,()=>markRoute("/api/v1/payments")(req,res,async()=>{
    try {
      assert.notEqual(res.trace,secret);
      resumeTrace(id,res);
      assert.equal(res.trace,id);
      logEvent("example_failure","error",{error:new Error(secret),password:secret});
      await confirmReservation({correlationId:id,reservationId:"test",quantity:10},secret);
      res.emit("finish"); res.emit("close");resolve();
    } catch(error){reject(error);}
  })));
  assert.equal(savedJob.correlationId,id);
  assert.equal(lines.filter(l=>l.event==="http_request").length,1);
  assert.equal(lines.at(-1).route,"/api/v1/payments/:id");
  assert.ok(lines.every(l=>l.correlationId===id));
  assert.ok(!JSON.stringify(lines).includes(secret));
  async function outgoing(url) {
    const {data}=await axios.get(url,{adapter:async c=>({data:c.headers.get("X-Correlation-ID")??"none",status:200,headers:{},config:c})});
    return data;
  }
  await Promise.all([id,randomUUID()].map(ref=>withTrace(ref,async()=>{
    await new Promise(resolve=>setTimeout(resolve,3));
    assert.equal(correlationId(),ref);
    assert.equal(await outgoing("http://localhost:5001/internal/v1/events/e"),ref);
    assert.equal(await outgoing("https://api-m.sandbox.paypal.com/v2/checkout/orders"),"none");
  })));
} finally {process.stdout.write=saved;}
console.log("PASS: trace isolation, internal propagation, payment handoff, redaction and one request log");

