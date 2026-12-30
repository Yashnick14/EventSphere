import axios from "axios";

let cachedRate = null;
let lastUpdated = 0;

// Get USD to LKR exchange rate
export async function getExchangeRate() {
  const oneHour = 60 * 60 * 1000;

  // Reuse the rate for one hour
  if (cachedRate && Date.now() - lastUpdated < oneHour) {
    return cachedRate;
  }

  const response = await axios.get(process.env.EXCHANGE_RATE_URL, {
    timeout: 10000,
  });

  const rate = response.data.rates?.LKR;

  // Validate API response
  if (
    response.data.result !== "success" ||
    response.data.base_code !== "USD" ||
    !Number.isFinite(rate) ||
    rate <= 0
  ) {
    throw new Error("Invalid exchange rate");
  }

  cachedRate = rate;
  lastUpdated = Date.now();

  return rate;
}
