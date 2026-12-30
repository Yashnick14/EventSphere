import { history } from "../controllers/historyController.js";
import { Router } from "express";
import { checkEntry, previewEntry } from "../controllers/validationController.js";

const router = Router();

// Scan and validate ticket
router.post("/preview", previewEntry);
router.post("/scan", checkEntry);

router.get("/history", history);

export default router;
