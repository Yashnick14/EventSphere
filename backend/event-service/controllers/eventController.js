import { logEvent } from "../services/observability.js";
import { findAllEvents, findEventById } from "../models/eventModel.js";

// Get all events
export async function getAllEvents(req, res) {
  try {
    const events = await findAllEvents();

    res.status(200).json(events);
  } catch (error) {
    logEvent("eventcontroller_failed","error",{error});
    res.status(500).json({ message: "Failed to load events" });
  }
}

// Get one event
export async function getEventById(req, res) {
  try {
    const event = await findEventById(req.params.id);

    if (!event || event.status !== "PUBLISHED") {
      return res.status(404).json({ message: "Event not found" });
    }

    res.status(200).json(event);
  } catch (error) {
    logEvent("eventcontroller_failed","error",{error});
    res.status(500).json({ message: "Failed to load event" });
  }
}
