import {apiResponses,missingRoute,apiFailure} from "./middleware/apiErrors.js";
import {mountDocs} from "./routes/apiDocs.js";
import { traceRequest, markRoute, logEvent } from "./services/observability.js";
import { startEventRecovery } from "./services/eventRecoveryService.js";
import organiserRoutes from "./routes/organiserRoutes.js";
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import "./config/db.js";
import eventRoutes from "./routes/eventRoutes.js";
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

// Default route
app.get("/", (req, res) => {
  res.send("Server is running");
});

// Health check
app.get("/health", (req, res) => {
  res.status(200).json({ status: "OK" });
});

// Organiser routes
app.use("/api/v1/organiser/events", markRoute("/api/v1/organiser/events"), organiserRoutes);

// Public event routes
app.use("/api/v1/events", markRoute("/api/v1/events"), eventRoutes);

// Internal service routes
app.use("/internal/v1", markRoute("/internal/v1"), internalRoutes);

app.use(missingRoute);
app.use(apiFailure);

// Start server
if (!process.env.HOST || !process.env.FRONTEND_ORIGIN) throw new Error("HOST and FRONTEND_ORIGIN required");
export default app;
if (process.env.NODE_ENV !== "production") {
  app.listen(PORT, process.env.HOST, () => {
    startEventRecovery();
    logEvent("service_started","info",{});
  });
}
