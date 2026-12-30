import { Router } from "express";

import { overview } from "../controllers/analyticsController.js";
import { manage } from "../controllers/organiserController.js";

import { authenticate, authorize } from "../middleware/authMiddleware.js";

const router = Router();

// Protect all organiser routes
router.use(authenticate, authorize("Organiser"));

// Organiser analytics
router.get("/analytics", overview);

// Event management
router.get("/", manage);
router.post("/", manage);
router.patch("/:id", manage);
router.delete("/:id", manage);

export default router;
