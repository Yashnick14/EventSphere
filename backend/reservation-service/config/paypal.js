import axios from "axios";
import "dotenv/config";

// Generate PayPal access token
export async function getAccessToken() {
  if (process.env.PAYPAL_BASE_URL !== "https://api-m.sandbox.paypal.com") throw new Error("Sandbox only");
  const response = await axios.post(
    `${process.env.PAYPAL_BASE_URL}/v1/oauth2/token`,
    "grant_type=client_credentials",
    {
      auth: {
        username: process.env.PAYPAL_CLIENT_ID,
        password: process.env.PAYPAL_CLIENT_SECRET,
      },

      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },

      timeout: 10000,
    },
  );

  return response.data.access_token;
}
