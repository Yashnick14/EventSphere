import { captureOrder } from "../controllers/captureController.js";
import express from "express";

import {
  getPaymentQuote,
  createOrder,
} from "../controllers/paymentController.js";

const router = express.Router();

// Calculate payment amount
router.post("/quote/:id", getPaymentQuote);

// Create PayPal order
router.post("/create-order/:id", createOrder);

router.post("/capture-order/:id", captureOrder);

export default router;
