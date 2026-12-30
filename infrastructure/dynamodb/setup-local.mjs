import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(
  new URL("../../backend/event-service/package.json", import.meta.url),
);

const {
  DynamoDBClient,
  CreateTableCommand,
  DescribeTableCommand,
} = require("@aws-sdk/client-dynamodb");

// Read CloudFormation template
const template = JSON.parse(
  readFileSync(new URL("./eventsphere-db.json", import.meta.url), "utf8"),
);

const localEnv = require("dotenv").parse(readFileSync(new URL("../../backend/event-service/.env",import.meta.url)));
const endpoint = new URL(localEnv.DYNAMODB_ENDPOINT);
if (!["localhost","127.0.0.1"].includes(endpoint.hostname) || endpoint.protocol !== "http:") throw new Error("DynamoDB Local required");
// Connect to DynamoDB Local
const client = new DynamoDBClient({
  region: "ap-south-1",
  endpoint: endpoint.origin,
  credentials: {
    accessKeyId: "local",
    secretAccessKey: "local",
  },
});

// Create tables
for (const resource of Object.values(template.Resources)) {
  const { PointInTimeRecoverySpecification, ...table } = resource.Properties;

  // Enable DynamoDB Streams
  if (table.StreamSpecification) {
    table.StreamSpecification.StreamEnabled = true;
  }

  try {
    await client.send(new CreateTableCommand(table));

    console.log("Created", table.TableName);
  } catch (error) {
    if (error.name !== "ResourceInUseException") throw error;

    const { Table } = await client.send(
      new DescribeTableCommand({
        TableName: table.TableName,
      }),
    );

    if (Table.KeySchema[0].AttributeName !== table.KeySchema[0].AttributeName) {
      throw new Error("Different primary key on " + table.TableName);
    }

    console.log("Already exists", table.TableName);
  }
}

client.destroy();
