import assert from "node:assert/strict";
import { validQuantity } from "../services/bookingLimit.js";
import { createReservation } from "../controllers/reservationController.js";

assert.ok(validQuantity(1));
assert.ok(validQuantity(20));
for (const quantity of [0, -1, 1.5, "20", 21, 100]) {
  assert.equal(validQuantity(quantity), false);
  let code;
  await createReservation({
    user:{userId:"test"}, body:{eventId:"test",reservationId:"test",quantity}
  }, {status(n){code=n;return this},json(){}});
  assert.equal(code,400);
}
console.log("PASS: 1 and 20 accepted by rule, invalid and oversized requests return 400");
