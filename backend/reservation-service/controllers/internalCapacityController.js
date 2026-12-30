import { logEvent } from "../services/observability.js";
import {
  createCapacity,
  findCapacity,
  updateCapacity,
  decidePolicy,
} from "../models/capacityModel.js";

// Initialise capacity for a new event
export async function initialiseCapacity(req, res) {
  const { eventId } = req.params;
  const { totalCapacity } = req.body || {};

  // Validate event ID
  if (!eventId || !eventId.trim()) {
    return res.status(400).json({
      message: "Invalid event ID",
    });
  }

  // Validate capacity
  if (!Number.isSafeInteger(totalCapacity) || totalCapacity <= 0) {
    return res.status(400).json({
      message: "Capacity must be a positive whole number",
    });
  }

  try {
    const capacity = await createCapacity(eventId, totalCapacity);

    return res.status(201).json(capacity);
  } catch (error) {
    // Handle repeated requests safely
    if (error.name === "ConditionalCheckFailedException") {
      try {
        const existing = await findCapacity(eventId);

        if (existing?.totalCapacity === totalCapacity) {
          return res.status(200).json(existing);
        }

        return res.status(409).json({
          message: "Capacity already exists with a different value",
        });
      } catch (readError) {
        logEvent("capacity_lookup_failed","error",{error:readError});

        return res.status(500).json({
          message: "Failed to retrieve capacity",
        });
      }
    }

    logEvent("capacity_creation_failed","error",{error});

    return res.status(500).json({
      message: "Failed to create capacity",
    });
  }
}

// Modify an existing event's capacity
export async function modifyCapacity(req, res) {
  const { eventId } = req.params;

  const { previousCapacity, totalCapacity, capacityVersion, organiserId, revision } = req.body || {};

  // Validate capacity values
  if (
    typeof organiserId !== "string" || !organiserId.trim() ||
    !Number.isSafeInteger(revision) || revision < 0 ||
    !Number.isSafeInteger(previousCapacity) ||
    previousCapacity <= 0 ||
    !Number.isSafeInteger(totalCapacity) ||
    totalCapacity <= 0 ||
    !Number.isSafeInteger(capacityVersion) ||
    capacityVersion < 0 ||
    capacityVersion >= Number.MAX_SAFE_INTEGER
  ) {
    return res.status(400).json({
      message: "Invalid capacity details",
    });
  }

  try {
    const capacity = await updateCapacity(
      eventId,
      previousCapacity,
      totalCapacity,
      capacityVersion,
      organiserId,
      revision,
    );

    const {totalCapacity:total, remainingCapacity, capacityVersion:version} = capacity;
    return res.json({eventId, totalCapacity:total, remainingCapacity, capacityVersion:version});
  } catch (error) {
    if (error.name === "ConditionalCheckFailedException") {
      return res.status(409).json({
        message:
          "Capacity changed or cannot be reduced below existing bookings. Please refresh.",
      });
    }

    logEvent("capacity_update_failed","error",{error});

    return res.status(500).json({
      message: "Failed to update capacity",
    });
  }
}

export async function policy(req,res) {
  const {organiserId,revision,previousStatus,nextStatus} = req.body ?? {};
  const allowed = new Map([
    ["DRAFT", ["DRAFT","PUBLISHED","CANCELLED"]],
    ["PUBLISHED", ["PUBLISHED","CANCELLED"]],
    ["CANCELLED", ["DELETED"]],
  ]);
  if (typeof organiserId !== "string" || !organiserId.trim() ||
      !Number.isSafeInteger(revision) || revision < 1 ||
      !allowed.get(previousStatus)?.includes(nextStatus)) return res.sendStatus(400);
  try {
    const result = await decidePolicy(req.params.eventId, req.body);
    if (!result) return res.sendStatus(409);
    return res.json(result);
  } catch (error) {
    logEvent("policy_unavailable","error",{error});
    return res.sendStatus(503);
  }
}
