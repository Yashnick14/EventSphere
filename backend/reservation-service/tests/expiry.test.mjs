import db from '../config/db.js';
import { CreateTableCommand, DeleteTableCommand } from '@aws-sdk/client-dynamodb';
import { PutCommand, GetCommand } from '@aws-sdk/lib-dynamodb';
import assert from 'node:assert/strict';
import { expireReservations } from '../services/expiryService.js';
import { saveReservation, findReservation, releaseReservation } from '../models/reservationModel.js';

if (process.env.DYNAMODB_ENDPOINT !== 'http://127.0.0.1:8000') {
  throw new Error('Run from reservation-service using DynamoDB Local only.');
}
const c = process.env.CAPACITY_TABLE = 'TempC' + Date.now();
const r = process.env.RESERVATIONS_TABLE = 'TempR' + Date.now();
const created = [];
try{
for(const [TableName,AttributeName] of [[c,"eventId"],[r,"reservationId"]]){
await db.send(new CreateTableCommand({TableName,AttributeDefinitions:[{AttributeName,AttributeType:"S"}],KeySchema:[{AttributeName,KeyType:"HASH"}],BillingMode:"PAY_PER_REQUEST"}));created.push(TableName)}
const eventId="TEST";await db.send(new PutCommand({TableName:c,Item:{eventId,remainingCapacity:10}}));
const count=async()=> (await db.send(new GetCommand({TableName:c,Key:{eventId},ConsistentRead:true}))).Item.remainingCapacity;
const base={attendeeId:"A",eventId,quantity:2,reservationStatus:"PENDING",paymentStatus:"PENDING",expiresAt:new Date(Date.now()-10000).toISOString()};
for(const [reservationId,fields] of Object.entries({old:{},new:{expiresAt:new Date(Date.now()+600000).toISOString()},paid:{paymentStatus:"PAID"},legacy:{}})){
const item={...base,reservationId,...fields};if(reservationId==='legacy')delete item.expiresAt;await saveReservation(item)}
await expireReservations();await expireReservations();assert.equal(await count(),4);assert.equal((await findReservation("old")).reservationStatus,"EXPIRED");
const race={...base,reservationId:"race"};await saveReservation(race);
await Promise.allSettled([releaseReservation(race),releaseReservation(race,true)]);await expireReservations();assert.equal(await count(),4);for (const id of ["new","paid","legacy"]) assert.equal((await findReservation(id)).reservationStatus,"PENDING");
console.log("PASS",await count(),(await findReservation("race")).reservationStatus)
}finally{for(const TableName of created)await db.send(new DeleteTableCommand({TableName}))}
