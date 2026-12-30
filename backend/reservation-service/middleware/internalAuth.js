import { timingSafeEqual } from "node:crypto";

// Authenticate internal capacity requests
export default function internalAuth(req, res, next) {
  const key = process.env.CAPACITY_WRITE_KEY;

  if (!key || key.length < 32) {
    return res.status(503).json({
      message: "Internal authentication unavailable",
    });
  }

  const expected = Buffer.from("Bearer " + key);
  const received = Buffer.from(req.get("authorization") || "");

  if (
    received.length !== expected.length ||
    !timingSafeEqual(received, expected)
  ) {
    return res.status(401).json({
      message: "Invalid service credentials",
    });
  }

  next();
}
