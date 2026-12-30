import { logEvent } from "../services/observability.js";
import axios from "axios";
import { stageChange, settleChange, unfinishedChanges } from "../models/organiserModel.js";

async function complete(current) {
  const next = current.pendingChange;
  // Verify the actual change, including on recovery. Never trust a browser flag.
  const keys = new Set([...Object.keys(current), ...Object.keys(next)]);
  const contentOnly = [...keys].every(key =>
    ["description", "bannerUrl", "revision", "pendingChange"].includes(key) ||
    JSON.stringify(current[key]) === JSON.stringify(next[key])
  );
  const base = new URL(process.env.RESERVATION_SERVICE_URL);
  const key = process.env.CAPACITY_WRITE_KEY;
  if (!key || key.length < 32 ||
      (base.protocol !== "https:" && !(["localhost","127.0.0.1"].includes(base.hostname) || (process.env.EVENTSPHERE_LOCAL_DOCKER === "1" && process.env.NODE_ENV !== "production" && [process.env.LOCAL_RESERVATION_ORIGIN].includes(base.origin))))) {
    throw new Error("Invalid lifecycle configuration");
  }
  const {data} = await axios.put(base.origin + "/internal/v1/capacity/" +
    encodeURIComponent(current.eventId) + "/policy", {
      organiserId:current.organiserId, revision:next.revision,
      previousStatus:current.status, nextStatus:next.status, contentOnly,
    }, {
      headers:{Authorization:"Bearer "+key}, timeout:3000,
      signal:AbortSignal.timeout(3500), proxy:false, maxRedirects:0,
    });
  if (data?.revision !== next.revision || typeof data.accepted !== "boolean") {
    throw new Error("Invalid capacity decision");
  }
  await settleChange(current, data.accepted);
  return data.accepted;
}

export async function saveChanges(next) {
  const current = await stageChange(next);
  let accepted;
  try { accepted = await complete(current); }
  catch (error) {
    logEvent("event_change_pending","error",{error});
    throw Object.assign(new Error("Change pending. Refresh after recovery."), {httpStatus:503});
  }
  if (!accepted) throw Object.assign(new Error("Sold or held tickets prevent this change. Refresh before retrying."), {httpStatus:409});
}

export async function recoverChanges() {
  let key;
  do {
    const page = await unfinishedChanges(key);
    for (const current of page.Items ?? []) {
      try { await complete(current); }
      catch (error) { logEvent("change_still_pending","error",{error}); }
    }
    key = page.LastEvaluatedKey;
  } while (key);
}
