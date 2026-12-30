import assert from "node:assert/strict";
import express from "express";
import {mountDocs} from "../routes/apiDocs.js";
import {once} from "node:events";

for (const mode of ["development","off","production"]) {
  process.env.NODE_ENV=mode;
  process.env.API_DOCS=mode==="off"?"off":"on";
  const app=express();
  mountDocs(app);
  const server=app.listen(0,"127.0.0.1");
  await once(server,"listening");
  try {
    const get=path=>fetch("http://127.0.0.1:"+server.address().port+path);
    for(const path of ["/swagger","/swagger/swagger-ui.css","/swagger/swagger-ui-bundle.js","/swagger/init.js","/swagger/spec.json","/docs","/openapi.json"]){
      const response=await get(path);
      assert.equal(response.status,mode==="development"?200:404,path);
      await response.text();
    }
    if(mode==="development"){
      const spec=await (await get("/swagger/spec.json")).json();
      assert.deepEqual(Object.keys(spec.components.securitySchemes),["Cognito"]);
      assert.ok(!Object.keys(spec.paths).some(p=>p.startsWith("/internal/")));
      assert.ok(spec.paths["/health"].get);
      console.log(spec.info.title,Object.values(spec.paths).flatMap(p=>Object.keys(p)).length,"interactive operations");
    }
  } finally {server.close();server.closeAllConnections()}
}
console.log("PASS Swagger routes, assets and access settings");
