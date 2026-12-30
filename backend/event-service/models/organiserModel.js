import {
  GetCommand,
  ScanCommand,
  PutCommand,
  UpdateCommand,
  QueryCommand,
} from "@aws-sdk/lib-dynamodb";
import db from "../config/db.js";
import { getEventCapacity } from "../services/capacityService.js";

const events = process.env.EVENTS_TABLE;


async function read(TableName, eventId) {
  const result = await db.send(
    new GetCommand({
      TableName,
      Key: { eventId },
      ConsistentRead: true,
    }),
  );
  return result.Item;
}

// Retrieve organiser's event and capacity
export async function ownedEvent(eventId, owner) {
  const event = await read(events, eventId);

  // Verify ownership and event status
  if (
    event?.organiserId !== owner ||
    event.deletedAt || event.pendingChange || event.status === "DELETED" ||
    event.status === "INITIALISING"
  ) {
    return null;
  }

  const seats = await getEventCapacity(eventId);

  return { event, seats };
}

export async function listOwned(owner) {
  let key;
  const items = [];
  do {
    const page = await db.send(
      new QueryCommand({
        TableName: events,
        IndexName: "organiserId-index",
        KeyConditionExpression: "organiserId = :owner",
        ExpressionAttributeValues: { ":owner": owner },
        ExclusiveStartKey: key,
      }),
    );
    for (const item of page.Items) {
      const record = await ownedEvent(item.eventId, owner);
      if (record) items.push({ ...record.event, ...record.seats });
    }
    key = page.LastEvaluatedKey;
  } while (key);
  return items;
}

// Hide past events without changing historical sales or capacity.
export async function archiveExpired(event, day) {
  await db.send(new UpdateCommand({
    TableName: events,
    Key: { eventId: event.eventId },
    UpdateExpression: "SET deletedAt = :now",
    ConditionExpression: "organiserId = :owner AND eventDate < :day AND attribute_not_exists(deletedAt) AND attribute_not_exists(pendingChange) AND (revision = :rev OR (attribute_not_exists(revision) AND :rev = :zero))",
    ExpressionAttributeValues: {
      ":owner": event.organiserId, ":day": day, ":now": new Date().toISOString(),
      ":rev": event.revision ?? 0, ":zero": 0,
    },
  }));
}

// Create event record
export async function createEvent(event) {
  try {
    await db.send(
      new PutCommand({
        TableName: events,
        Item: event,
        ConditionExpression: "attribute_not_exists(eventId)",
      }),
    );

    return event;
  } catch (error) {
    // Retrieve existing event during a retry
    if (error.name !== "ConditionalCheckFailedException") {
      throw error;
    }

    return read(events, event.eventId);
  }
}

// Complete event creation after capacity is available
export async function finishDraft(event) {
  try {
    const result = await db.send(
      new UpdateCommand({
        TableName: events,

        Key: {
          eventId: event.eventId,
        },

        UpdateExpression: "SET #s = :draft REMOVE requestedCapacity, recoverAfter, recoveryAttempts",

        ConditionExpression:
          "#s = :initial AND organiserId = :owner AND requestedCapacity = :total",

        ExpressionAttributeNames: {
          "#s": "status",
        },

        ExpressionAttributeValues: {
          ":initial": "INITIALISING",
          ":draft": "DRAFT",
          ":owner": event.organiserId,
          ":total": event.requestedCapacity,
        },

        ReturnValues: "ALL_NEW",
      }),
    );

    return result.Attributes;
  } catch (error) {
    if (error.name !== "ConditionalCheckFailedException") {
      throw error;
    }

    return read(events, event.eventId);
  }
}

// Store an intent first so a crash can be recovered using the same revision.
export async function stageChange(next) {
  const result = await db.send(new UpdateCommand({
    TableName: events, Key: {eventId: next.eventId},
    UpdateExpression: "SET pendingChange = :next",
    ConditionExpression: "organiserId = :owner AND attribute_not_exists(deletedAt) AND attribute_not_exists(pendingChange) AND " +
      "(revision = :old OR (attribute_not_exists(revision) AND :old = :zero))",
    ExpressionAttributeValues: {":owner":next.organiserId, ":old":next.revision-1, ":next":next, ":zero":0},
    ReturnValues:"ALL_NEW",
  }));
  return result.Attributes;
}

export async function settleChange(current, accepted) {
  const { pendingChange, ...original } = current;
  const item = accepted ? pendingChange : {...original, revision:pendingChange.revision};
  await db.send(new PutCommand({
    TableName:events, Item:item,
    ConditionExpression:"pendingChange = :expected",
    ExpressionAttributeValues:{":expected":pendingChange},
  }));
}

export function unfinishedChanges(key) {
  return db.send(new ScanCommand({
    TableName:events, ExclusiveStartKey:key, ConsistentRead:true,
    FilterExpression:"attribute_exists(pendingChange)",
  }));
}

// Local recovery includes legacy drafts without a recovery timestamp.
export function pendingDrafts(key) {
  return db.send(new ScanCommand({
    TableName: events,
    ExclusiveStartKey: key,
    FilterExpression: "#s = :initial AND (attribute_not_exists(recoverAfter) OR recoverAfter <= :now) AND (attribute_not_exists(recoveryAttempts) OR recoveryAttempts < :limit)",
    ExpressionAttributeNames: { "#s": "status" },
    ExpressionAttributeValues: { ":initial": "INITIALISING", ":now": Date.now(), ":limit": 5 },
    ProjectionExpression: "eventId, organiserId, requestedCapacity, recoveryAttempts",
  }));
}

// Claim one attempt. A second worker cannot claim the same retry window.
export async function claimDraft(event) {
  const attempt = event.recoveryAttempts ?? 0;
  if (!Number.isInteger(attempt) || attempt < 0 || attempt >= 5) return false;
  const now = Date.now();
  try {
    await db.send(new UpdateCommand({
      TableName: events,
      Key: { eventId: event.eventId },
      UpdateExpression: "SET recoverAfter = :later, recoveryAttempts = :next",
      ConditionExpression: "#s = :initial AND organiserId = :owner AND requestedCapacity = :total AND " +
        "(attribute_not_exists(recoverAfter) OR recoverAfter <= :now) AND " +
        "(recoveryAttempts = :attempt OR (attribute_not_exists(recoveryAttempts) AND :attempt = :zero))",
      ExpressionAttributeNames: { "#s": "status" },
      ExpressionAttributeValues: {
        ":initial": "INITIALISING", ":owner": event.organiserId, ":total": event.requestedCapacity,
        ":now": now, ":later": now + 60000 * 2 ** attempt,
        ":attempt": attempt, ":zero": 0, ":next": attempt + 1,
      },
    }));
    return true;
  } catch (error) {
    if (error.name === "ConditionalCheckFailedException") return false;
    throw error;
  }
}
