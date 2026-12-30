import assert from "node:assert/strict";
import { eventStats as combine } from "../services/analyticsService.js";
import { summarise as sales } from "../../reservation-service/models/reportModel.js";
import { summarise as entriesFor } from "../../ticketing-service/models/reportModel.js";

function eventStats(events, bookings, tickets, entries, now) {
  const ids = new Set(events.filter(e=>e.status==="PUBLISHED").map(e=>e.eventId));
  function indexed(rows) {
    return new Map(rows.map(({eventId,...values})=>[eventId, values]));
  }
  return combine(events, indexed(sales(ids,bookings,now)), indexed(entriesFor(ids,tickets,entries)));
}

const event = { eventId:"a", title:"A", eventDate:"2030-01-01", status:"PUBLISHED", totalCapacity:10, remainingCapacity:5 };
const booking = {eventId:"a", currency:"LKR", quantity:2, totalAmount:5000, reservationStatus:"CONFIRMED", paymentStatus:"PAID"};
const hold = {...booking, reservationStatus:"PENDING", paymentStatus:"PENDING", expiresAt:"2030-01-01"};
const entry = {eventId:"a", ticketId:"1", result:"APPROVED"};
const result = eventStats([event,{...event,eventId:"b",status:"DRAFT"}],
  [booking,hold,{...hold,quantity:1,expiresAt:"2020-01-01",paymentStatus:"PROCESSING"},
    {...hold,expiresAt:"2020-01-01"},{...booking,eventId:"b"},{...booking,eventId:"other"},
    {...booking,reservationStatus:"CANCELLED"},{...booking,paymentStatus:"PENDING"}],
  [{eventId:"a",ticketStatus:"USED"},{eventId:"a",ticketStatus:"VALID"}],
  [entry,entry,{...entry,ticketId:"2",result:"DENIED"},{...entry,eventId:"other",ticketId:"3"}],Date.parse("2027-01-01"));
assert.deepEqual(result,[{eventId:"a",title:"A",eventDate:event.eventDate,capacity:10,available:5,sold:2,held:3,revenue:5000,valid:1,checkedIn:1}]);
assert.deepEqual(eventStats([],[],[],[]),[]);
console.log("PASS: LKR sales, holds, expiry, capacity, valid tickets, unique approvals, event scope and empty data");

const [group] = eventStats([event], [], [{eventId:"a", ticketStatus:"VALID", quantity:10}],
  [{...entry,quantity:10},{...entry,quantity:10}]);
assert.equal(group.valid,10);
assert.equal(group.checkedIn,10);
console.log("PASS: group size counted once");
