import { listMine } from "../controllers/attendeeController.js";
import { Router } from "express";
import { reservationTickets } from "../controllers/qrController.js";

const router = Router();
router.get("/mine", listMine);

router.get("/reservation/:id", reservationTickets);
export default router;
