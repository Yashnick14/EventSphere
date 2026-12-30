import dist from "swagger-ui-dist";

export function mountSwagger(app, local, spec) {
  const paths = Object.fromEntries(Object.entries(spec.paths)
    .filter(([path]) => !path.startsWith("/internal/")));
  const { Cognito } = spec.components.securitySchemes;
  const interactive = {
    ...spec, paths, servers: [{url:"/"}],
    components: {...spec.components, securitySchemes:{Cognito}}
  };

  app.get("/swagger/spec.json", local, (req,res) => res.json(interactive));
  for (const file of ["swagger-ui.css","swagger-ui-bundle.js"]) {
    app.get("/swagger/"+file, local, (req,res) =>
      res.sendFile(file,{root:dist.getAbsoluteFSPath(),cacheControl:false}));
  }
  app.get("/swagger/init.js",local,(req,res)=>res.type("js").send(`
    SwaggerUIBundle({
      url: "/swagger/spec.json",
      dom_id: "#swagger-ui",
      validatorUrl: null,
      persistAuthorization: false,
      queryConfigEnabled: false,
      docExpansion: "list",
      displayRequestDuration: true,
      filter: true
    });
  `));
  app.get("/swagger",local,(req,res)=>{
    res.set("Content-Security-Policy","default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'");
    res.send(`<!doctype html><html lang="en"><head>
      <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
      <title>EventSphere | Swagger UI</title>
      <link rel="stylesheet" href="/swagger/swagger-ui.css">
      </head><body style="margin:0">
      <header style="background:#08182e;color:white;padding:18px 4%;font:16px system-ui">
      <b>EVENTSPHERE</b> &nbsp; Local API testing &nbsp; &middot; &nbsp;
      <a style="color:#92ceff" href="/docs">Full reference</a>
      <p style="font-size:14px">Execute sends a real request to this service. Use synthetic data and sandbox payments only.</p></header>
      <div id="swagger-ui"></div>
      <script src="/swagger/swagger-ui-bundle.js"></script>
      <script src="/swagger/init.js"></script></body></html>`);
  });
}
