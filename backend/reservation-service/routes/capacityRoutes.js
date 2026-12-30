import express from "express";
import { getCapacity } from "../controllers/capacityController.js";

const router = express.Router();

router.get("/:eventId", getCapacity);

export default router;
