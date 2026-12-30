const { createRequire } = require("node:module");

const sdk = createRequire(require.resolve("./event-service/package.json"));

const { DynamoDBClient } = sdk("@aws-sdk/client-dynamodb");

const { DynamoDBDocumentClient, PutCommand } = sdk("@aws-sdk/lib-dynamodb");

const events = require("./events.json");

const localEnv = sdk("dotenv").parse(require("node:fs").readFileSync(require("node:path").join(__dirname,"event-service/.env")));
const endpoint = new URL(localEnv.DYNAMODB_ENDPOINT);
if (!["localhost","127.0.0.1"].includes(endpoint.hostname) || endpoint.protocol !== "http:") throw new Error("DynamoDB Local required");
// Connect to DynamoDB Local
const db = DynamoDBDocumentClient.from(
  new DynamoDBClient({
    region: "ap-south-1",
    endpoint: endpoint.origin,
    credentials: {
      accessKeyId: "local",
      secretAccessKey: "local",
    },
  }),
);

// Insert a record without overwriting existing data
async function insert(TableName, Item) {
  try {
    await db.send(
      new PutCommand({
        TableName,
        Item,
        ConditionExpression: "attribute_not_exists(eventId)",
      }),
    );

    console.log("Created", TableName, Item.eventId);
  } catch (error) {
    if (error.name !== "ConditionalCheckFailedException") {
      throw error;
    }

    console.log("Skipped", TableName, Item.eventId);
  }
}

// Insert events and ticket capacities
async function seed() {
  for (const event of events) {
    await insert("EventSphere-Events", {
      eventId: event.id,
      title: event.title,
      venue: event.venue,
      category: event.category,
      description: event.description,
      eventDate: event.date,
      eventTime: event.time,
      ticketPrice: event.priceLkr,
      currency: "LKR",
      organiserId: event.organiserId,
      status: "PUBLISHED",
    });

    await insert("EventSphere-Capacity", {
      eventId: event.id,
      totalCapacity: event.capacity,
      remainingCapacity: event.capacity,
    });
  }
}

seed().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
