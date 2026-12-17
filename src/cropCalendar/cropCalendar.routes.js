
import express from "express";

import {
    addCalendarTaskController,
    listCalendarTasksController
} from "./cropCalendar.controller.js";

import { authenticateToken } from "../middleware/auth.middleware.js";

const router = express.Router();

// ADD CALENDAR TASK
router.post(
    "/addCalendarTask",
    authenticateToken,
    addCalendarTaskController
);

// LIST CALENDAR TASKS
router.get(
    "/listCalendarTask",
    authenticateToken,
    listCalendarTasksController
);

export default router;
