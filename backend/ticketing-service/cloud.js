import {
  SecretsManagerClient,
  GetSecretValueCommand,
} from "@aws-sdk/client-secrets-manager";
import { readFileSync } from "node:fs";
import { createServer } from "node:https";

const service = "ticketing";
const names = ["ISSUANCE_KEY", "TICKET_REPORT_KEY"];
const tables = {
  TICKETS_TABLE: "EventSphere-Tickets",
  VALIDATIONS_TABLE: "EventSphere-Validations",
};
const destinations = ["RESERVATION_SERVICE_URL"];
const env = process.env;

export async function configure(readSecret) {
  if (
    env.NODE_ENV !== "production" ||
    env.AWS_REGION !== "ap-south-1" ||
    env.DYNAMODB_ENDPOINT ||
    env.EVENTSPHERE_LOCAL_DOCKER
  )
    throw Error("Expected Mumbai cloud configuration");
  if (
    !env.FRONTEND_ORIGIN ||
    new URL(env.FRONTEND_ORIGIN).origin !== env.FRONTEND_ORIGIN ||
    !env.FRONTEND_ORIGIN.startsWith("https://") ||
    !env.COGNITO_USER_POOL_ID ||
    !env.COGNITO_CLIENT_ID
  )
    throw Error("Missing or invalid frontend or Cognito configuration");
  for (const key of destinations) {
    const url = new URL(env[key]);
    if (url.protocol !== "https:" || url.origin !== env[key])
      throw Error("Invalid " + key);
  }
  if (
    service === "reservation" &&
    (!env.EXCHANGE_RATE_URL?.startsWith("https://") || !env.PAYPAL_BASE_URL)
  )
    throw Error("Payment configuration missing");
  Object.assign(env, tables);
  for (const name of names) {
    const value = await readSecret(name);
    if (name === "PAYPAL_SANDBOX") {
      const keys = JSON.parse(value);
      for (const field of ["PAYPAL_CLIENT_ID", "PAYPAL_CLIENT_SECRET"]) {
        if (typeof keys[field] !== "string" || !keys[field].trim())
          throw Error("Missing " + field);
        env[field] = keys[field];
      }
    } else {
      if (typeof value !== "string" || value.length < 32)
        throw Error("Invalid " + name);
      env[name] = value;
    }
  }
}

export async function boot() {
  const client = new SecretsManagerClient({ region: "ap-south-1" });
  try {
    await configure(
      async (name) =>
        (
          await client.send(
            new GetSecretValueCommand({ SecretId: "EventSphere/" + name }),
          )
        ).SecretString,
    );
  } finally {
    client.destroy();
  }
  if (process.argv[2] === "job") {
    throw Error("No scheduled job");
    return;
  }
  const { default: app } = await import("./server.js");
  const tls = {
    key: readFileSync("/tls/tls.key"),
    cert: readFileSync("/tls/tls.crt"),
  };
  createServer(tls, app).listen(Number(env.PORT), env.HOST, () =>
    console.log(JSON.stringify({ event: "https_started", service })),
  );
}
