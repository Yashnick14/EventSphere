import "dotenv/config";
import { retryFailedRequest } from "./models/ticketModel.js";

const requestId = process.argv[2];

// Restrict recovery to DynamoDB Local
if (
  !((process.env.EVENTSPHERE_LOCAL_DOCKER === "1" && process.env.NODE_ENV !== "production" && Boolean(process.env.LOCAL_DB_ORIGIN) && process.env.DYNAMODB_ENDPOINT === process.env.LOCAL_DB_ORIGIN) || /^http:\/\/(localhost|127\.0\.0\.1):8000\/?$/.test(
    process.env.DYNAMODB_ENDPOINT,
  ))
) {
  console.error("DynamoDB Local is required.");
  process.exit(1);
}

if (!requestId) {
  console.error("Please provide a ticket request ID.");
  process.exit(1);
}

try {
  await retryFailedRequest(requestId);

  console.log("Ticket request queued for recovery.");
  console.log("Request ID:", requestId);
} catch (error) {
  if (error.name === "ConditionalCheckFailedException") {
    console.error("Request does not exist or is not failed.");
  } else {
    console.error("Recovery failed:", error.message);
  }

  process.exitCode = 1;
}
