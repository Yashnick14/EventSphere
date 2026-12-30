import {apiResponses,missingRoute,apiFailure} from "./middleware/apiErrors.js";
import {mountDocs} from "./routes/apiDocs.js";
import { traceRequest, markRoute, logEvent } from "./services/observability.js";
import issuanceRoutes from "./routes/issuanceRoutes.js";
import reportRoutes from "./routes/reportRoutes.js";
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import "./config/db.js";

import { startExpiryWorker } from "./services/expiryService.js";
import { startReconciliationWorker } from "./services/reconciliationService.js";

import { authenticate, authorize } from "./middleware/authMiddleware.js";

import capacityRoutes from "./routes/capacityRoutes.js";
import reservationRoutes from "./routes/reservationRoutes.js";
import paymentRoutes from "./routes/paymentRoutes.js";
import internalRoutes from "./routes/internalRoutes.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT;

// Middleware
app.use(traceRequest);
app.use(cors({ origin: process.env.FRONTEND_ORIGIN || false, exposedHeaders: ["X-Correlation-ID"] }));
app.use(apiResponses);
mountDocs(app);
app.use(express.json());
app.use("/internal/v1/issuance", markRoute("/internal/v1/issuance"), issuanceRoutes);
app.use("/internal/v1/reports", markRoute("/internal/v1/reports"), reportRoutes);

// Default route
app.get("/", (req, res) => {
  res.send("Server is running");
});

// Health check
app.get("/health", (req, res) => {
  res.status(200).json({ status: "OK" });
});

// Public capacity routes
app.use("/api/v1/capacity", markRoute("/api/v1/capacity"), capacityRoutes);

// Internal service routes
app.use("/internal/v1", markRoute("/internal/v1"), internalRoutes);

// Protected reservation routes
app.use(
  "/api/v1/reservations", markRoute("/api/v1/reservations"),
  authenticate,
  authorize("Attendee"),
  reservationRoutes,
);

// Protected payment routes
app.use("/api/v1/payments", markRoute("/api/v1/payments"), authenticate, authorize("Attendee"), paymentRoutes);

app.use(missingRoute);
app.use(apiFailure);

// Start server
if (!process.env.HOST || !process.env.FRONTEND_ORIGIN) throw new Error("HOST and FRONTEND_ORIGIN required");
export default app;
if (process.env.NODE_ENV !== "production") {
  app.listen(PORT, process.env.HOST, () => {
    startExpiryWorker();
    startReconciliationWorker();
    logEvent("service_started","info",{});
  });
}
