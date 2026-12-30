import { STATUS_CODES } from "node:http";
import { correlationId, logEvent } from "../services/observability.js";

const codes = {
  400:"INVALID_REQUEST", 401:"UNAUTHENTICATED", 403:"FORBIDDEN", 404:"NOT_FOUND",
  409:"CONFLICT", 413:"PAYLOAD_TOO_LARGE", 415:"UNSUPPORTED_MEDIA_TYPE",
  422:"UNPROCESSABLE", 500:"INTERNAL_ERROR", 502:"BAD_GATEWAY", 503:"SERVICE_UNAVAILABLE",
};

// Keep existing message, approved and application-specific code fields.
export function apiResponses(req,res,next) {
  const json = res.json.bind(res);
  const sendStatus = res.sendStatus.bind(res);
  res.json = body => {
    const status = res.statusCode;
    if (status < 400) return json(body);
    res.set("Cache-Control","no-store");
    return json({
      code: body?.code || codes[status] || "REQUEST_FAILED",
      message: body?.message || STATUS_CODES[status] || "Request failed",
      correlationId: correlationId(),
      ...(typeof body?.approved === "boolean" ? {approved:body.approved} : {}),
      ...(body?.eventId ? {eventId:body.eventId} : {}),
    });
  };
  res.sendStatus = status => status < 400 ? sendStatus(status) : res.status(status).json({});
  next();
}

export function missingRoute(req,res) {
  res.status(404).json({message:"Route not found"});
}

export function apiFailure(error,req,res,next) {
  if (res.headersSent) return next(error);
  const status = [400,413,415].includes(error.status) ? error.status : 500;
  logEvent("request_failed",status===500?"error":"warn",{status,error});
  if (error.type === "entity.parse.failed") {
    return res.status(400).json({code:"INVALID_JSON",message:"Malformed JSON body"});
  }
  return res.status(status).json({});
}
