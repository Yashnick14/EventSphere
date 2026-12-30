import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";
import axios from "axios";

const service = "reservation-service";
const context = new AsyncLocalStorage();
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const valid = value => typeof value === "string" && uuid.test(value);

export function correlationId() {
  return context.getStore()?.id ?? randomUUID();
}

export function resumeTrace(id, res) {
  const state = context.getStore();
  if (!state || !valid(id)) return;
  state.id = id;
  if (!res?.headersSent) res?.setHeader?.("X-Correlation-ID", id);
}

export function withTrace(id, work) {
  return context.run({id: valid(id) ? id : randomUUID()}, work);
}

// Allow only predefined diagnostic fields. Never serialize requests or exceptions.
export function logEvent(event, level = "info", data = {}) {
  const record = {timestamp:new Date().toISOString(), service, level, event,
    correlationId:valid(data.correlationId) ? data.correlationId : correlationId()};
  for (const name of ["status","durationMs","quantity","attempt","delayMs","dependencyStatus"]) {
    if (Number.isFinite(data[name])) record[name]=data[name];
  }
  if (data.error) {
    const known = ["Error","TypeError","RangeError","AxiosError","CanceledError",
      "ConditionalCheckFailedException","TransactionCanceledException","ValidationException",
      "ResourceNotFoundException","TimeoutError","AbortError","SyntaxError"];
    record.errorType = known.includes(data.error.name) ? data.error.name : "Other";
    if (Number.isInteger(data.error.response?.status)) record.dependencyStatus=data.error.response.status;
  }
  if (data.method && /^[A-Z]{3,8}$/.test(data.method)) record.method=data.method;
  if (data.route) record.route=data.route;
  process.stdout.write(JSON.stringify(record)+"\n");
}

export function traceRequest(req,res,next) {
  const start = performance.now();
  const header = req.get("x-correlation-id");
  withTrace(header,()=>{
    const state = context.getStore();
    res.setHeader("X-Correlation-ID",state.id);
    let logged=false;
    function finish(status){
      if(logged) return;
      logged=true;
      // Use registered route patterns instead of paths containing user identifiers.
      const route = typeof req.route?.path === "string" ?
        (state.mount || "") + req.route.path : "unmatched";
      logEvent("http_request",status>=500?"error":status>=400?"warn":"info",{
        correlationId:state.id,route,method:req.method,status,
        durationMs:Math.round(performance.now()-start),
      });
    }
    res.once("finish",()=>finish(res.statusCode));
    res.once("close",()=>finish(res.writableFinished ? res.statusCode : 499));
    next();
  });
}

// Only fixed application route prefixes are passed here.
export function markRoute(prefix) {
  return (req,res,next)=>{
    const state=context.getStore();
    if(state) state.mount=prefix;
    next();
  };
}

axios.interceptors.request.use(config=>{
  const state=context.getStore();
  if (!state || !config.url) return config;
  const url = new URL(config.url,config.baseURL);
  const targets=[process.env.EVENT_SERVICE_URL, process.env.RESERVATION_SERVICE_URL,
    process.env.TICKETING_SERVICE_URL].filter(Boolean);
  if ((url.pathname.startsWith("/internal/v1/") || url.pathname.startsWith("/api/v1/capacity/")) &&
      targets.some(base=>new URL(base).origin===url.origin)) {
    config.headers["X-Correlation-ID"]=state.id;
  }
  return config;
});
