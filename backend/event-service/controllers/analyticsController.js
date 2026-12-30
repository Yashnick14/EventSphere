import { logEvent } from "../services/observability.js";
import { listOwned } from "../models/organiserModel.js";
import { readActivity } from "../models/analyticsModel.js";
import { eventStats } from "../services/analyticsService.js";

export async function overview(req, res) {
  res.set("Cache-Control", "no-store");
  try {
    const events = await listOwned(req.user.userId);
    const ids = new Set(
      events.filter((e) => e.status === "PUBLISHED").map((e) => e.eventId),
    );
    const activity = await readActivity(ids);
    res.json({ events, rows: eventStats(events, ...activity) });
  } catch (error) {
    logEvent("analytics_unavailable","error",{error});
    res.status(503).json({ message: "Could not load organiser analytics." });
  }
}
