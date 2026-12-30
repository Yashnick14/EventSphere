import {
  apiResponses,
  missingRoute,
  apiFailure,
} from "./middleware/apiErrors.js";
import { mountDocs } from "./routes/apiDocs.js";
import { traceRequest, markRoute, logEvent } from "./services/observability.js";
import reportRoutes from "./routes/reportRoutes.js";
import express from "express";
import cors from "cors";
import dotenv from "dotenv";

import "./config/db.js";

import { authenticate, authorize } from "./middleware/authMiddleware.js";

import ticketRoutes from "./routes/ticketRoutes.js";
import validationRoutes from "./routes/validationRoutes.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT;

// Middleware
app.use(traceRequest);
app.use(
  cors({
    origin: process.env.FRONTEND_ORIGIN || false,
    exposedHeaders: ["X-Correlation-ID"],
  }),
);
app.use(apiResponses);
mountDocs(app);
app.use(express.json());
app.use(
  "/internal/v1/reports",
  markRoute("/internal/v1/reports"),
  reportRoutes,
);

// Default route
app.get("/", (req, res) => {
  res.send("Server is running");
});

// Health check
app.get("/health", (req, res) => {
  res.status(200).json({ status: "OK" });
});

// Attendee ticket routes
app.use(
  "/api/v1/tickets",
  markRoute("/api/v1/tickets"),
  authenticate,
  authorize("Attendee"),
  ticketRoutes,
);

// Staff validation routes
app.use(
  "/api/v1/validations",
  markRoute("/api/v1/validations"),
  authenticate,
  authorize("Staff"),
  validationRoutes,
);

app.use(missingRoute);
app.use(apiFailure);

// Start server
if (!process.env.HOST || !process.env.FRONTEND_ORIGIN)
  throw new Error("HOST and FRONTEND_ORIGIN required");
export default app;
if (process.env.NODE_ENV !== "production") {
  app.listen(PORT, process.env.HOST, () => {
    logEvent("service_started", "info", {});
  });
}
