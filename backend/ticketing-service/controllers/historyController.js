import { logEvent } from "../services/observability.js";
import { getEntries } from "../models/historyModel.js";

export async function history(req, res) {
  res.set("Cache-Control", "no-store");

  try {
    const entries = await getEntries();
    const approvals = entries
      .filter((row) => row.result === "APPROVED")
      .sort((a, b) => b.validatedAt.localeCompare(a.validatedAt))
      .map((row) => ({
        reference: row.validationId.slice(0, 8).toUpperCase(),
        eventId: row.eventId,
        validatedAt: row.validatedAt,
        quantity: row.quantity ?? 1,
      }));
    res.json(approvals);
  } catch (error) {
    logEvent("historycontroller_failed","error",{error});
    res.status(500).json({ message: "Could not load entry history" });
  }
}
