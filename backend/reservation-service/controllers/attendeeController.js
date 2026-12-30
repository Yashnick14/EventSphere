import { logEvent } from "../services/observability.js";
import { findMine } from "../models/attendeeModel.js";

// Get authenticated attendee's reservations
export async function listMine(req, res) {
  res.set("Cache-Control", "no-store");

  try {
    const attendeeId = req.user.userId;

    const items = await findMine(attendeeId);

    items.sort((a, b) =>
      String(b.createdAt).localeCompare(String(a.createdAt)),
    );

    res.status(200).json(items);
  } catch (error) {
    logEvent("attendeecontroller_failed","error",{error});

    res.status(500).json({
      message: "Could not load your reservations",
    });
  }
}
