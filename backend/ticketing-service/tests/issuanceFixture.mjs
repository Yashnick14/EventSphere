// Route the ticket test to the isolated test tables in this process.
import axios from "axios";
import {randomUUID} from "node:crypto";
if(!process.env.TICKET_REQUESTS_TABLE?.startsWith("IssuerTest-")) throw Error("Isolated test tables required");
process.env.RESERVATION_SERVICE_URL="http://127.0.0.1:5002";
process.env.ISSUANCE_KEY=randomUUID();
const {default:router}=await import("../../reservation-service/routes/issuanceRoutes.js");
axios.post=async(url,body,options)=>new Promise((resolve,reject)=>{
  const request={method:"POST",url:"/"+url.split("/").pop(),body,get:()=>options.headers.Authorization};
  const response={status(n){this.n=n;return this},set(){},sendStatus(n){this.n=n;this.json(null)},
    json(data){if(this.n>=400)reject(Object.assign(new Error("HTTP "+this.n),{response:{status:this.n}}));
    else resolve({data});}};
  router.handle(request,response,reject);
});
