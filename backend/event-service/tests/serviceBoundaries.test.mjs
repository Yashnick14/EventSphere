// No network or live tables. Use node tests/serviceBoundaries.test.mjs in event-service.
import assert from "node:assert/strict";
import axios from "axios";
import {existsSync} from "node:fs";
const clientPath = new URL("../../ticketing-service/node_modules/axios/index.js",import.meta.url);
const ticketHttp = existsSync(clientPath) ? (await import(clientPath.href)).default : axios;
Object.assign(process.env,{
  RESERVATION_SERVICE_URL:"http://localhost:5002", CAPACITY_WRITE_KEY:"c".repeat(64),
  ISSUANCE_KEY:"q".repeat(64),EVENTS_TABLE:"Events",CAPACITY_TABLE:"Capacity",
  RESERVATIONS_TABLE:"Reservations",TICKETS_TABLE:"Tickets",TICKET_REQUESTS_TABLE:"Requests",
});
const {default:edb}=await import("../config/db.js");
const {default:rdb}=await import("../../reservation-service/config/db.js");
const {default:tdb}=await import("../../ticketing-service/config/db.js");
const {saveChanges,recoverChanges}=await import("../services/eventLifecycle.js");
const {default:policy}=await import("../../reservation-service/routes/internalRoutes.js");
const {default:jobs}=await import("../../reservation-service/routes/issuanceRoutes.js");
const {issueTickets}=await import("../../ticketing-service/services/ticketService.js");
const {getRequest}=await import("../../ticketing-service/models/qrModel.js");
const {saveReservation}=await import("../../reservation-service/models/reservationModel.js");
function call(router,url,body,config,method){
  return new Promise((resolve,reject)=>{
    const res={set(){},status(n){this.n=n;return this;},sendStatus(n){this.n=n;this.json(null);},
      json(data){if(this.n>=400)reject(Object.assign(Error("HTTP "+this.n),{response:{status:this.n}}));else resolve({data:structuredClone(data)});}};
    router.handle({url,method,body,get:()=>config?.headers.Authorization},res,reject);
  });
}
let event={eventId:"e",organiserId:"o",status:"DRAFT",revision:1};
let seats={eventId:"e",totalCapacity:100,remainingCapacity:100};
console.log("Simulating lost response: one pending-event warning is expected.");
let lose=true;
edb.send=async({input:i})=>{
  assert.equal(i.TableName,"Events");
  if(i.FilterExpression)return {Items:event.pendingChange?[event]:[]};
  if(i.Item){event=i.Item;return {};}
  event={...event,pendingChange:i.ExpressionAttributeValues[":next"]};
  return {Attributes:event};
};
rdb.send=async({input:i})=>{
  if(i.TransactItems){
    const u=i.TransactItems[0].Update;
    assert.equal(u.TableName,"Capacity");
    assert.match(u.ConditionExpression,/policyRevision = :revision AND saleState = :published/);
    assert.equal(i.TransactItems.length,2);
    return {};
  }
  assert.equal(i.TableName,"Capacity");
  if(!i.UpdateExpression)return {Item:structuredClone(seats)};
  const v=i.ExpressionAttributeValues;
  assert.match(i.ConditionExpression,/remainingCapacity = :remaining/);
  Object.assign(seats,{policyRevision:v[":rev"],policyOwner:v[":owner"],saleState:v[":state"],policyTarget:v[":target"],policyAccepted:v[":ok"]});
  return {};
};
axios.put=async(url,body,cfg)=>{
  const response=await call(policy,"/capacity/e/policy",body,cfg,"PUT");
  if(lose){lose=false;throw Error("simulated lost response");}
  return response;
};
await assert.rejects(saveChanges({...event,status:"PUBLISHED",revision:2}),{httpStatus:503});
assert.ok(event.pendingChange);
await recoverChanges();
assert.equal(event.status,"PUBLISHED");
assert.equal(event.pendingChange,undefined);
await saveReservation({eventId:"e",quantity:1},2);
seats.remainingCapacity=99;
await assert.rejects(saveChanges({...event,status:"CANCELLED",revision:3}),{httpStatus:409});
assert.equal(event.status,"PUBLISHED");
assert.equal(event.revision,3);
seats.remainingCapacity=100;
await saveChanges({...event,status:"CANCELLED",revision:4});
assert.equal(seats.saleState,"CANCELLED");
await saveChanges({...event,status:"DELETED",revision:5});
assert.equal(event.status,"DELETED");
console.log("PASS publication recovery, booking guard shape, held seats, cancellation, deletion");
const job={reservationId:"r",requestId:"r",eventId:"e",attendeeId:"a",quantity:10,ticketPrice:100,currency:"LKR",status:"PENDING"};
let paid=false, ticket, lostAck=true;
rdb.send=async({input:i})=>{
  if(i.TransactItems){
    const [check,update]=i.TransactItems;
    assert.equal(check.ConditionCheck.TableName,"Reservations");
    assert.equal(update.Update.TableName,"Requests");
    assert.deepEqual(update.Update.ExpressionAttributeValues[":allocated"],job.allocatedIds);
    job.ticketIds=job.allocatedIds; job.status="COMPLETED";delete job.allocatedIds;
    return {};
  }
  if(i.TableName==="Reservations")return {Item:{...job,reservationStatus:"CONFIRMED",paymentStatus:paid?"PAID":"PENDING"}};
  assert.equal(i.TableName,"Requests");
  if(i.UpdateExpression)job.allocatedIds=i.ExpressionAttributeValues[":ids"];
  return {Item:structuredClone(job)};
};
tdb.send=async({input:i})=>{
  if(i.Key)return {Item:ticket};
  const action=i.TransactItems[0].Put;
  assert.equal(action.TableName,"Tickets");
  assert.equal(action.ConditionExpression,"attribute_not_exists(ticketId)");
  if(ticket)throw Object.assign(Error(),{name:"TransactionCanceledException"});
  ticket=action.Item;return {};
};
ticketHttp.post=async(url,body,cfg)=>{
  const op="/"+url.split("/").pop();
  if(op==="/complete" && lostAck){lostAck=false;throw Error("lost acknowledgement");}
  return call(jobs,op,body,cfg,"POST");
};
await assert.rejects(call(jobs,"/lookup",{id:"r"},null,"POST"),/401/);
await assert.rejects(issueTickets({...job}),/422/);
assert.equal(ticket,undefined);
paid=true;
await assert.rejects(issueTickets({...job}),/lost acknowledgement/);
const savedId=ticket.ticketId;
const [pass]=await issueTickets({...job});
assert.equal(pass.ticketId,savedId);
assert.equal(pass.quantity,10);
assert.deepEqual((await getRequest("r")).ticketIds,[savedId]);
assert.equal(job.status,"COMPLETED");
await assert.rejects(issueTickets({...job,ticketIds:[]}),/409/);
console.log("PASS authentication, unpaid denial, one group QR after lost acknowledgement, replay rejected");

