import "dotenv/config";
import axios from "axios";

export async function issuance(operation, data) {
  const key = process.env.ISSUANCE_KEY;
  const base = new URL(process.env.RESERVATION_SERVICE_URL);
  if (!key || key.length < 32 ||
      (base.protocol !== "https:" && !(["localhost","127.0.0.1"].includes(base.hostname) || (process.env.EVENTSPHERE_LOCAL_DOCKER === "1" && process.env.NODE_ENV !== "production" && [process.env.LOCAL_RESERVATION_ORIGIN].includes(base.origin))))) {
    throw new Error("Invalid issuance configuration");
  }
  const response = await axios.post(base.origin+"/internal/v1/issuance/"+operation,data,{
    headers:{Authorization:"Bearer "+key},timeout:4000,
    signal:AbortSignal.timeout(4500),proxy:false,maxRedirects:0,
  });
  return response.data;
}
