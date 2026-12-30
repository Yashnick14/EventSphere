import { policy } from "../controllers/internalCapacityController.js";
import express from "express";

import internalAuth from "../middleware/internalAuth.js";

import {
  initialiseCapacity,
  modifyCapacity,
} from "../controllers/internalCapacityController.js";

const router = express.Router();

// Protect internal routes
router.use(internalAuth);

// Create capacity
router.put("/capacity/:eventId", initialiseCapacity);

// Update existing capacity
router.patch("/capacity/:eventId", modifyCapacity);

router.put("/capacity/:eventId/policy", policy);
export default router;
