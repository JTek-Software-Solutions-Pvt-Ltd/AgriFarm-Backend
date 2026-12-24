import express from "express";

import {
    importHistoricalMandi,
    importDailyMandi
} from "./mandi.controller.js";

const router = express.Router();

router.post("/historical", importHistoricalMandi);
router.post("/daily", importDailyMandi);

export default router;