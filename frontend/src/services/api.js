import axios from "axios";
import { getAccessToken } from "./authService";

// Event Service
export const eventAPI = axios.create({
  baseURL: import.meta.env.VITE_EVENT_API_URL,
  timeout: 5000,
});

// Reservation Service
export const reservationAPI = axios.create({
  baseURL: import.meta.env.VITE_RESERVATION_API_URL,
  timeout: 5000,
});

// Ticketing Service
export const ticketingAPI = axios.create({
  baseURL: import.meta.env.VITE_TICKETING_API_URL,
  timeout: 5000,
});

// Attach Cognito access token
async function attachToken(config) {
  const url = new URL(config.url, config.baseURL);

  // Only send tokens to our configured backend
  if (url.origin !== new URL(config.baseURL).origin) {
    throw new Error("Invalid API destination");
  }

  // Public endpoints
  if (
    config.method === "get" &&
    (url.pathname === "/api/v1/events" ||
      url.pathname.startsWith("/api/v1/events/") ||
      url.pathname.startsWith("/api/v1/capacity/"))
  ) {
    return config;
  }

  const token = await getAccessToken();

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
}

// Apply authentication to all three services
eventAPI.interceptors.request.use(attachToken);
reservationAPI.interceptors.request.use(attachToken);
ticketingAPI.interceptors.request.use(attachToken);
