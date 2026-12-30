import { logEvent } from "../services/observability.js";
import { findExpiredHolds, releaseReservation } from "../models/reservationModel.js";

export async function expireReservations() {
  let key;
  do {
    const page = await findExpiredHolds(key);
    for (const hold of page.Items) {
      try {
        await releaseReservation(hold, true);
        logEvent("expired_reservation","info",{correlationId:hold.correlationId});
      } catch (error) {
        // A cancellation may have already released this hold.
        logEvent("release_skipped","warn",{correlationId:hold.correlationId,error});
      }
    }
    key = page.LastEvaluatedKey;
  } while (key);
}

// Local Express server only. Run immediately after a restart.
export function startExpiryWorker() {
  async function run() {
    try {
      await expireReservations();
    } catch (error) {
      logEvent("expiry_check_failed","error",{error});
    } finally {
      setTimeout(run, 10000);
    }
  }
  run();
}
