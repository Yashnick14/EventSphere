import { logEvent } from "../services/observability.js";
import { today } from "../services/eventExpiry.js";
import { saveChanges } from "../services/eventLifecycle.js";
import { createHash } from "node:crypto";

import {
  archiveExpired,
  listOwned,
  ownedEvent,
  createEvent,
  finishDraft,
} from "../models/organiserModel.js";

import {
  checkCapacity,
  checkContent,
  checkDetails,
  requireValue,
} from "../services/eventRules.js";

import { createEventCapacity, resizeCapacity } from "../services/capacityService.js";

export async function manage(req, res) {
  const owner = req.user.userId;
  const body = req.body || {};
  res.set("Cache-Control", "no-store");
  try {
    if (req.method === "GET") {
      return res.json(await listOwned(owner));
    }
    // Create a new event
    if (req.method === "POST") {
      const eventId = body.requestId;

      // Validate unique request ID
      requireValue(
        typeof eventId === "string" &&
          /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(
            eventId,
          ),
        "Invalid creation request ID.",
      );

      const details = checkDetails(body);
      const total = checkCapacity(body.totalCapacity);

      // Identify repeated requests with identical details
      const creationData = createHash("sha256")
        .update(JSON.stringify([details, total]))
        .digest("hex");

      // Save event before requesting capacity
      const event = await createEvent({
        ...details,
        eventId,
        organiserId: owner,
        currency: "LKR",
        status: "INITIALISING",
        revision: 1,
        requestedCapacity: total,
        recoverAfter: Date.now() + 60000,
        creationData,
      });

      // Prevent conflicting or unauthorised retries
      requireValue(
        event?.organiserId === owner &&
          event.creationData === creationData &&
          !event.deletedAt && event.status !== "DELETED",
        "This request ID is already in use. Check Manage events.",
        409,
      );

      // Event already created successfully
      if (event.status !== "INITIALISING") {
        if (event.pendingChange) return res.status(409).json({message:"Event update in progress."});
        return res.status(200).json(event);
      }

      // Request capacity from Reservation Service
      try {
        await createEventCapacity(eventId, total);
      } catch (error) {
        logEvent("capacity_setup_failed","error",{error});

        return res.status(503).json({
          message:
            "Setup pending. Check Manage events before creating another draft.",
          eventId,
        });
      }

      // Complete event creation
      const draft = await finishDraft(event);

      requireValue(
        draft?.organiserId === owner && draft.status === "DRAFT",
        "Event changed. Refresh Manage events.",
        409,
      );

      return res.status(201).json(draft);
    }
    const record = await ownedEvent(req.params.id, owner);
    requireValue(record, "Event not found.", 404);
    const { event, seats } = record;
    requireValue(
      body.revision === (event.revision ?? 0),
      "Refresh before editing this event.",
      409,
    );
    const day = today();
    if (event.eventDate < day && event.status !== "CANCELLED") {
      requireValue(req.method === "DELETE", "This event has expired.", 409);
      await archiveExpired(event, day);
      return res.sendStatus(204);
    }
    if (req.method === "DELETE") {
      requireValue(
        event.status === "CANCELLED",
        "Only cancelled or expired events can be deleted.",
        409,
      );
      // Keep the event and capacity records for historical references.
      event.status = "DELETED";
      event.deletedAt = new Date().toISOString();
      event.revision = (event.revision ?? 0) + 1;
      await saveChanges(event);
      return res.sendStatus(204);
    }
    requireValue(event.status !== "CANCELLED", "This event is cancelled.", 409);
    const action = body.action;
    if (action === "capacity") {
      const total = checkCapacity(body.totalCapacity);
      requireValue(
        body.previousCapacity === seats.totalCapacity &&
        body.capacityVersion === seats.capacityVersion,
        "Capacity changed. Refresh before editing.", 409,
      );
      requireValue(total >= seats.totalCapacity - seats.remainingCapacity,
        "Capacity cannot be lower than sold and held tickets.", 409);

      try {
        const updated = await resizeCapacity(event, seats, total);
        return res.json({ ...event, ...updated });
      } catch (error) {
        if (error.response?.status === 409) {
          return res.status(409).json({ message: "Event or capacity changed. Refresh and review." });
        }
        return res.status(503).json({ message: "Capacity update unconfirmed. Refresh before retrying." });
      }
    } else if (action === "edit") {
      const contentOnly = Object.keys(body).every(key =>
        ["description", "bannerUrl", "action", "revision"].includes(key)
      );
      if (!contentOnly) {
        requireValue(seats.remainingCapacity === seats.totalCapacity,
          "Tickets are held or sold. Reopen Edit to change the description or banner.", 409);
      }
      Object.assign(event, contentOnly ? checkContent(body) : checkDetails(body));
    } else if (action === "publish" && event.status === "DRAFT") {
      checkDetails(event);
      event.status = "PUBLISHED";
    } else if (action === "cancel") {
      event.status = "CANCELLED";
    } else {
      return res.status(400).json({ message: "Invalid event action." });
    }
    event.revision = (event.revision ?? 0) + 1;
    await saveChanges(event);
    res.json(event);
  } catch (error) {
    if (error.httpStatus)
      return res.status(error.httpStatus).json({ message: error.message });
    if (error.name === "ConditionalCheckFailedException") {
      return res.status(409).json({
        message:
          "The event changed or has held or sold tickets. Refresh before retrying.",
      });
    }
    if (error.isAxiosError) return res.status(503).json({ message: "Capacity service unavailable." });
    logEvent("organisercontroller_failed","error",{error});
    res.status(500).json({ message: "Could not process the event." });
  }
}
