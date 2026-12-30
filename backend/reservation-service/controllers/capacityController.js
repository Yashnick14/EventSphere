import { logEvent } from "../services/observability.js";
import { findCapacity } from "../models/capacityModel.js";

// Retrieve available ticket capacity
export async function getCapacity(req, res) {
  res.set("Cache-Control", "no-store");

  try {
    const capacity = await findCapacity(req.params.eventId);

    if (!capacity) {
      return res.status(404).json({
        message: "Capacity not found",
      });
    }

    res.status(200).json({
      eventId: capacity.eventId,
      totalCapacity: capacity.totalCapacity,
      remainingCapacity: capacity.remainingCapacity,
      capacityVersion: capacity.capacityVersion ?? 0,
      soldOut: capacity.remainingCapacity === 0,
    });
  } catch (error) {
    logEvent("capacity_retrieval_failed","error",{error});

    res.status(500).json({
      message: "Failed to load capacity",
    });
  }
}
