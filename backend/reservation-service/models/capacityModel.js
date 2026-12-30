import { GetCommand, PutCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import db from "../config/db.js";

const table = process.env.CAPACITY_TABLE;

// Retrieve event capacity
export async function findCapacity(eventId) {
  const result = await db.send(
    new GetCommand({
      TableName: table,
      Key: { eventId },
      ConsistentRead: true,
    }),
  );

  return result.Item;
}

// Create event capacity
export async function createCapacity(eventId, totalCapacity) {
  const capacity = {
    eventId,
    totalCapacity,
    remainingCapacity: totalCapacity,
  };

  await db.send(
    new PutCommand({
      TableName: table,
      Item: capacity,
      ConditionExpression: "attribute_not_exists(eventId)",
    }),
  );

  return capacity;
}

// Update capacity without affecting existing bookings
export async function updateCapacity(
  eventId,
  previousCapacity,
  totalCapacity,
  version,
  organiserId,
  revision,
) {
  const difference = totalCapacity - previousCapacity;
  const resize = {
      TableName: table,
      Key: { eventId },
      UpdateExpression:
        "SET totalCapacity = :total, " +
        "remainingCapacity = remainingCapacity + :difference, " +
        "capacityVersion = :next",

      ConditionExpression:
        "(attribute_not_exists(policyRevision) OR (policyRevision = :revision AND policyOwner = :owner AND saleState IN (:draft, :published))) AND " +
        "totalCapacity = :previous AND " +
        "remainingCapacity >= :minimum AND " +
        "(capacityVersion = :version OR " +
        "(attribute_not_exists(capacityVersion) AND :version = :zero))",

      ExpressionAttributeValues: {
        ":owner": organiserId, ":revision":revision, ":draft":"DRAFT", ":published":"PUBLISHED",
        ":total": totalCapacity,
        ":previous": previousCapacity,
        ":difference": difference,
        ":minimum": Math.max(0, -difference),
        ":version": version,
        ":next": version + 1,
        ":zero": 0,
      },

  };

  const result = await db.send(new UpdateCommand({...resize, ReturnValues:"ALL_NEW"}));
  return result.Attributes;
}

// Record the decision and the booking gate together. Retrying a revision replays its decision.
export async function decidePolicy(eventId, change) {
  const {organiserId,revision,previousStatus,nextStatus} = change;
  for (let attempt=0; attempt<3; attempt++) {
    const row = await findCapacity(eventId);
    if (!row || (row.policyOwner && row.policyOwner !== organiserId)) return null;
    if (row.policyRevision === revision) {
      if (row.policyTarget !== nextStatus) return null;
      return {revision, accepted:row.policyAccepted};
    }
    if (row.policyRevision !== undefined &&
        (row.policyRevision !== revision-1 || row.saleState !== previousStatus)) return null;
    const accepted = row.remainingCapacity === row.totalCapacity ||
      (change.contentOnly === true && previousStatus === "PUBLISHED" && nextStatus === "PUBLISHED");
    try {
      await db.send(new UpdateCommand({
        TableName:table, Key:{eventId},
        ConditionExpression:"totalCapacity = :total AND remainingCapacity = :remaining AND " +
          "(attribute_not_exists(policyRevision) OR (policyRevision = :old AND policyOwner = :owner))",
        UpdateExpression:"SET policyRevision = :rev, policyOwner = :owner, saleState = :state, policyAccepted = :ok, policyTarget = :target",
        ExpressionAttributeValues:{
          ":total":row.totalCapacity, ":remaining":row.remainingCapacity, ":old":revision-1,
          ":rev":revision, ":owner":organiserId, ":ok":accepted, ":target":nextStatus,
          ":state":accepted ? nextStatus : previousStatus,
        },
      }));
      return {revision, accepted};
    } catch (error) {
      if (error.name !== "ConditionalCheckFailedException") throw error;
    }
  }
  throw new Error("Concurrent capacity updates");
}
