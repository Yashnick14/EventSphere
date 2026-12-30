import { logEvent } from "../services/observability.js";
import {Router} from "express";
import {timingSafeEqual} from "node:crypto";
import {lookup, allocate, acknowledge, getPendingRequests, recordFailure, retryFailedRequest} from "../models/issuanceModel.js";

const router = Router();
router.use((req,res,next)=>{
  res.set("Cache-Control","no-store");
  const key = process.env.ISSUANCE_KEY;
  if (!key || key.length<32) return res.sendStatus(503);
  const expected = Buffer.from("Bearer "+key);
  const actual = Buffer.from(req.get("authorization") || "");
  if (actual.length !== expected.length || !timingSafeEqual(actual,expected)) return res.sendStatus(401);
  next();
});

router.post("/:operation",async(req,res)=>{
  const op = req.params.operation;
  const {id,cursor,offset,retries,ids,reason} = req.body ?? {};
  try {
    if (op==="pending") {
      const page = await getPendingRequests(cursor);
      return res.json({Items:page.Items, Count:page.Items.length, LastEvaluatedKey:page.LastEvaluatedKey});
    }
    if (typeof id !== "string" || !id.trim()) return res.sendStatus(400);
    const job = await lookup(id);
    if (op==="lookup") return res.json({request:job ?? null});
    if (!job) return res.sendStatus(404);
    if (op==="retry") {
      await retryFailedRequest(id);
      return res.json({ok:true});
    }
    if (job.status !== "PENDING" || offset !== (job.issuedCount ?? 0) ||
        retries !== (job.retryCount ?? 0)) return res.sendStatus(409);
    if (op==="failed") {
      const delay = reason==="invalid" ? undefined : [5000,15000,60000][retries];
      await recordFailure(job,reason==="invalid" ? "InvalidRequest" : "DeliveryFailed",delay);
      return res.json({ok:true});
    }
    if (job.requestId !== job.reservationId || !Number.isSafeInteger(job.quantity) ||
        job.quantity <= offset) return res.sendStatus(422);
    if (op==="allocate") {
      const allocated = await allocate(job);
      if (!allocated) return res.sendStatus(422);
      return res.json({ids:allocated,job});
    }
    if (op==="complete") {
      if (!Array.isArray(ids) || !ids.length || JSON.stringify(ids)!==JSON.stringify(job.allocatedIds)) {
        return res.sendStatus(409);
      }
      const issuedAt = new Date().toISOString();
      await acknowledge(job, ids.map(ticketId=>({
        ticketId,issuedAt,quantity:job.quantity<=20 ? job.quantity : 1,
      })));
      return res.json({ok:true});
    }
    res.sendStatus(404);
  } catch (error) {
    if (error.name==="ConditionalCheckFailedException" || error.name==="TransactionCanceledException") {
      return res.sendStatus(409);
    }
    logEvent("issuance_api_unavailable","error",{error});
    res.sendStatus(503);
  }
});
export default router;
