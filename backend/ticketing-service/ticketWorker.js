import { withTrace, logEvent } from "./services/observability.js";
import { getPendingRequests } from "./models/ticketModel.js";
import { issueTickets, handleFailure } from "./services/ticketService.js";

if (!((process.env.EVENTSPHERE_LOCAL_DOCKER === "1" && process.env.NODE_ENV !== "production" && Boolean(process.env.LOCAL_DB_ORIGIN) && process.env.DYNAMODB_ENDPOINT === process.env.LOCAL_DB_ORIGIN) || /^http:\/\/(127\.0\.0\.1|localhost):8000\/?$/.test(process.env.DYNAMODB_ENDPOINT))) {
  throw new Error("This worker requires DynamoDB Local on port 8000");
}

async function processRequests() {
  let key;
  do {
    const page = await getPendingRequests(key);
    for (const request of page.Items) {
      await withTrace(request.correlationId, async () => {
      try {
        const tickets = await issueTickets(request);
        logEvent("tickets_issued","info",{quantity:request.quantity});
      } catch (error) {
        try { await handleFailure(request, error); }
        catch (failure) { logEvent("delivery_retry_pending","error",{error:failure}); }
      }
      });
    }
    key = page.LastEvaluatedKey;
  } while (key);
}

logEvent("watching_local_ticket_requests","info",{});
async function run() {
  try {
    await processRequests();
  } catch (error) {
    logEvent("issuance_worker_unavailable","error",{error});
  }
  setTimeout(run, 5000);
}
run();
