import { mountSwagger } from "./swagger.js";
import { readFileSync } from "node:fs";
const spec = JSON.parse(readFileSync(new URL("../openapi.json",import.meta.url),"utf8"));

// Local read-only reference. No live requests, credentials or external scripts.
export function mountDocs(app) {
  if (process.env.NODE_ENV === "production" || process.env.API_DOCS === "off") return;
  function local(req,res,next) {
    if (!["::1","127.0.0.1","::ffff:127.0.0.1"].includes(req.socket.remoteAddress)) return res.sendStatus(404);
    res.set("Cache-Control","no-store");
    next();
  }
  app.get("/openapi.json",local,(req,res)=>res.json(spec));
  app.get("/docs",local,(req,res)=>res.send(page()));
  mountSwagger(app, local, spec);
}
function escape(text) {
  return String(text).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
}
function block(value) {
  return "<pre>"+escape(JSON.stringify(value,null,2))+"</pre>";
}
function page() {
  let html='<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+escape(spec.info.title)+'</title><style>body{max-width:980px;margin:auto;padding:32px 5%;font:16px/1.55 system-ui;background:#f4f7fb;color:#10243f}h1{margin:8px 0}a,b{color:#075aba}summary{cursor:pointer;overflow-wrap:anywhere}details{padding:16px;background:white;margin:10px 0;border:1px solid #d4dfed;border-radius:10px}pre{background:#10243f;color:#eef5ff;padding:16px;overflow:auto}small{color:#43556d}code{font-size:14px}</style>';
  html+='<b>EVENTSPHERE · API v1</b><h1>'+escape(spec.info.title)+'</h1><a href="/openapi.json">Open OpenAPI JSON</a> &middot; <a href="/swagger">Swagger UI</a><p>'+escape(spec.info.description)+'</p>';
  for(const [path,methods] of Object.entries(spec.paths)) {
    for(const [method,op] of Object.entries(methods)) {
      html+='<details><summary><b>'+method.toUpperCase()+'</b> <code>'+escape(path)+'</code><br><small>'+escape(op.tags[0]+' · '+op.summary)+'</small></summary><p>'+escape(op.description)+'</p>';
      const example=op.requestBody?.content["application/json"]?.example;
      if(example) html+="Example request"+block(example);
      html+="Operation"+block(op)+"</details>";
    }
  }
  return html+"<details><summary>Schemas and authentication</summary>"+block(spec.components)+"</details>";
}
