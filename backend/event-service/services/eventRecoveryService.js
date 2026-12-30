import { logEvent } from "../services/observability.js";
import { recoverChanges } from "./eventLifecycle.js";
import { pendingDrafts, claimDraft, finishDraft } from "../models/organiserModel.js";
import { createEventCapacity } from "./capacityService.js";

export async function recoverDrafts() {
  let key;
  do {
    const page = await pendingDrafts(key);
    for (const event of page.Items ?? []) {
      const { eventId, organiserId, requestedCapacity } = event;
      if (!eventId || !organiserId || !Number.isSafeInteger(requestedCapacity) || requestedCapacity < 1) {
        logEvent("draft_needs_review","error",{});
        continue;
      }
      try {
        if (!(await claimDraft(event))) continue;
        await createEventCapacity(eventId, requestedCapacity);
        const draft = await finishDraft(event);
        if (draft?.status === "DRAFT") logEvent("draft_ready","info",{});
      } catch (error) {
        const attempt = (event.recoveryAttempts ?? 0) + 1;
        logEvent("draft_recovery_failed","error",{attempt,error});
        if (attempt >= 5) logEvent("draft_needs_review","error",{});
      }
    }
    key = page.LastEvaluatedKey;
  } while (key);
}

export function startEventRecovery() {
  // Do not run a table scanner in each production pod.
  if (!((process.env.EVENTSPHERE_LOCAL_DOCKER === "1" && process.env.NODE_ENV !== "production" && Boolean(process.env.LOCAL_DB_ORIGIN) && process.env.DYNAMODB_ENDPOINT === process.env.LOCAL_DB_ORIGIN) || /^http:\/\/(localhost|127\.0\.0\.1):8000\/?$/.test(process.env.DYNAMODB_ENDPOINT))) return;
  async function run() {
    try {
      await Promise.allSettled([recoverDrafts(), recoverChanges()]).then(results => {
        for (const result of results) if (result.status === 'rejected') logEvent("recovery_failed","error",{});
      });
    } catch (error) {
      logEvent("draft_recovery_unavailable","error",{error});
    } finally {
      setTimeout(run, 60000);
    }
  }
  run();
}
