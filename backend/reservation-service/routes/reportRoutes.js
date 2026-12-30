import { logEvent } from "../services/observability.js";
import { Router } from "express";
import { timingSafeEqual } from "node:crypto";
import { readReport } from "../models/reportModel.js";

const router = Router();
router.post("/summary", async (req, res) => {
  res.set("Cache-Control", "no-store");
  const key = process.env.RESERVATION_REPORT_KEY;
  if (!key || key.length < 32) return res.sendStatus(503);
  const expected = Buffer.from("Bearer " + key);
  const actual = Buffer.from(req.get("authorization") || "");
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
    return res.sendStatus(401);
  }
  const ids = req.body?.eventIds;
  if (!Array.isArray(ids) || ids.length > 250 ||
      ids.some(id => typeof id !== "string" || !id.trim() || id.length > 128)) {
    return res.status(400).json({ message: "Invalid event list" });
  }
  if (!ids.length) return res.json([]);
  try {
    res.json(await readReport(new Set(ids)));
  } catch (error) {
    logEvent("report_unavailable","error",{error});
    res.status(503).json({ message: "Report unavailable" });
  }
});
export default router;
