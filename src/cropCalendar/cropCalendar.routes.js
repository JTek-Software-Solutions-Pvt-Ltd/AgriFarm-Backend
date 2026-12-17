
import express from "express";

import {
    addCalendarTaskController,
    listCalendarTasksController,deleteCalendarTaskController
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
// DELETE CALENDAR TASK (SOFT DELETE)
router.delete(
    "/deleteCalendarTask/:taskId",
    authenticateToken,
    deleteCalendarTaskController
);
export default router;
