import "dotenv/config";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";

// DynamoDB configuration
const config = {
  region: process.env.AWS_REGION,
};

// Local development configuration
if (process.env.DYNAMODB_ENDPOINT) {
  config.endpoint = process.env.DYNAMODB_ENDPOINT;

  config.credentials = {
    accessKeyId: "local",
    secretAccessKey: "local",
  };
}

// Create DynamoDB client
const client = new DynamoDBClient(config);

const db = DynamoDBDocumentClient.from(client);

export default db;
