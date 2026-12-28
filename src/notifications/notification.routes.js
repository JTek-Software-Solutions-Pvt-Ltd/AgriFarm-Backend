
import express from "express";

import {
    registerDevice,
    getNotificationList,
    getUnreadCount,
    markAsRead,
    markAllAsRead,
    dismissNotification,
    removeDeviceToken
} from "./notification.controller.js";

import { authenticateToken } from "../middleware/auth.middleware.js";

const router = express.Router();

router.use(authenticateToken);

// Register FCM device
router.post("/register-device", registerDevice);

// Get notification list
router.get("/list", getNotificationList);

// Get unread count
router.get("/unread-count", getUnreadCount);

// Mark all as read
router.patch("/read-all", markAllAsRead);

// Mark one notification as read
router.patch("/:id/read", markAsRead);

// Dismiss notification
router.patch("/:id/dismiss", dismissNotification);

// Deactivate device token
router.delete("/device-token", removeDeviceToken);

export default router;
