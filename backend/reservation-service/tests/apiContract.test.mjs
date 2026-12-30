import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {withTrace} from "../services/observability.js";
import {apiResponses,missingRoute,apiFailure} from "../middleware/apiErrors.js";
import {mountDocs} from "../routes/apiDocs.js";

const id=randomUUID();
withTrace(id,()=>{
  const res={statusCode:200,status(n){this.statusCode=n;return this},set(){},sendStatus(){},json(x){return x},send(x){return x}};
  apiResponses({},res,()=>{});
  assert.deepEqual(res.json({ok:true}),{ok:true});
  assert.equal(res.sendStatus(401).code,"UNAUTHENTICATED");
  assert.deepEqual(res.status(409).json({code:"ISSUANCE_FAILED",approved:false,message:"Conflict"}),
    {code:"ISSUANCE_FAILED",approved:false,message:"Conflict",correlationId:id});
  assert.equal(apiFailure({status:400,type:"entity.parse.failed"},{},res).code,"INVALID_JSON");
  assert.equal(apiFailure(new Error("secret"),{},res).message,"Internal Server Error");
  missingRoute({},res);
  assert.equal(res.statusCode,404);
  const routes={};
  process.env.NODE_ENV="test";
  process.env.API_DOCS="on";
  mountDocs({get(path,...handlers){routes[path]=handlers}});
  const [guard,read]=routes["/openapi.json"];
  let allowed=false;
  guard({socket:{remoteAddress:"192.0.2.1"}},res,()=>{allowed=true});
  assert.equal(allowed,false);
  res.status(200);
  guard({socket:{remoteAddress:"127.0.0.1"}},res,()=>{allowed=true});
  assert.ok(allowed);
  const doc=read({},res);
  assert.ok(routes["/docs"][1]({},res).includes("Open OpenAPI JSON"));
  const ids=new Set();
  for(const path of Object.values(doc.paths)) for(const op of Object.values(path)){
    assert.ok(op.operationId && !ids.has(op.operationId) && op.responses);
    ids.add(op.operationId);
  }
  JSON.stringify(doc,(k,v)=>{
    if(k==="$ref") assert.ok(v.slice(2).split("/").reduce((o,p)=>o?.[p],doc),v);
    return v;
  });
  console.log("PASS: error responses, docs, references and",ids.size,"operations");
});
