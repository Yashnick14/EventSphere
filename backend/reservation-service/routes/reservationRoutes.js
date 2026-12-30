import { listMine } from "../controllers/attendeeController.js";
import express from "express";

import {
  createReservation,
  getReservation,
  cancelReservation,
} from "../controllers/reservationController.js";

const router = express.Router();

// Create reservation
router.post("/", createReservation);

// Get reservation
router.get("/mine", listMine);

router.get("/:id", getReservation);

// Cancel reservation
router.patch("/:id/cancel", cancelReservation);

export default router;
