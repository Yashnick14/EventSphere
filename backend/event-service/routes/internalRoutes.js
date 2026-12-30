import express from "express";
import internalAuth from "../middleware/internalAuth.js";
import { getEventById } from "../controllers/eventController.js";

const router = express.Router();

// Protect internal routes
router.use(internalAuth);

// Retrieve a published event
router.get("/events/:id", getEventById);

export default router;
