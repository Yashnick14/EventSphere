import { logEvent } from "../services/observability.js";
import { validateTicket } from "../services/validationService.js";

// Validate ticket for entry
export function previewEntry(req, res) {
  return processEntry(req, res, true);
}

export function checkEntry(req, res) {
  return processEntry(req, res, false);
}

async function processEntry(req, res, preview) {
  try {
    const { qrCode, eventId } = req.body || {};

    const [status, message, quantity] = await validateTicket(qrCode, eventId, preview);

    res.status(status).json({
      approved: !preview && status === 200,
      quantity,
      message,
    });
  } catch (error) {
    logEvent("validationcontroller_failed","error",{error});

    res.status(503).json({
      approved: false,
      message: "Could not verify entry",
    });
  }
}
