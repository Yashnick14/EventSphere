import { timingSafeEqual } from "node:crypto";

// Authenticate internal service requests
export default function internalAuth(req, res, next) {
  const key = process.env.EVENT_LOOKUP_KEY;

  if (!key || key.length < 32) {
    return res.sendStatus(503);
  }

  const expected = Buffer.from("Bearer " + key);
  const received = Buffer.from(req.get("authorization") || "");

  if (
    received.length !== expected.length ||
    !timingSafeEqual(received, expected)
  ) {
    return res.sendStatus(401);
  }

  next();
}
