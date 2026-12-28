
import * as repository from "./notification.repository.js";

const allowedCategories = [
    "weather",
    "crops",
    "mandi",
    "disease",
    "calendar",
    "system"
];

const allowedTypes = [
    "alert",
    "advisory",
    "reminder",
    "update"
];

const allowedPriorities = [
    "low",
    "normal",
    "high",
    "critical"
];

const throwError = (message, statusCode = 400) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    throw error;
};

const validateId = (value, fieldName) => {
    const id = Number(value);

    if (!Number.isSafeInteger(id) || id <= 0) {
        throwError(`Invalid ${fieldName}.`);
    }

    return id;
};


// Register device
export const registerDevice = async (userId, input = {}) => {
    const deviceToken = String(input.device_token || "").trim();
    const deviceType = String(input.device_type || "").trim().toLowerCase();

    if (!deviceToken) {
        throwError("Device token is required.");
    }

    if (!["web", "android", "ios"].includes(deviceType)) {
        throwError("Invalid device type. Use web, android or ios.");
    }

    if (deviceToken.length > 4096) {
        throwError("Invalid device token length.");
    }

    return await repository.upsertDeviceToken(
        userId,
        deviceToken,
        deviceType,
        input.device_name
    );
};


// Get notification list
export const getNotificationList = async (
    userId,
    query = {}
) => {
    const category = query.category
        ? String(query.category).trim().toLowerCase()
        : null;

    if (category && !allowedCategories.includes(category)) {
        throwError("Invalid notification category.");
    }

    const search = query.search
        ? String(query.search).trim().slice(0, 100)
        : null;

    const unread =
        query.unread === "true" ||
        query.unread === true;

    const limit = Math.min(
        Math.max(Number(query.limit) || 20, 1),
        100
    );

    const page = Math.max(Number(query.page) || 1, 1);

    if (!Number.isSafeInteger(page)) {
        throwError("Invalid page number.");
    }

    const offset = (page - 1) * limit;

    if (!Number.isSafeInteger(offset)) {
        throwError("Invalid pagination values.");
    }

    const result = await repository.getNotifications(
        userId,
        {
            category,
            unread,
            search,
            limit,
            offset
        }
    );

    return {
        total: result.total,
        page,
        limit,
        totalPages: Math.ceil(result.total / limit),
        notifications: result.notifications
    };
};


// Get unread count
export const getUnreadNotificationCount = async (userId) => {
    return await repository.getUnreadCount(userId);
};


// Mark one as read
export const markAsRead = async (userId, notificationId) => {
    const id = validateId(notificationId, "notification ID");

    const result = await repository.markNotificationRead(
        userId,
        id
    );

    if (!result) {
        throwError("Notification not found.", 404);
    }

    return result;
};


// Mark all as read
export const markAllAsRead = async (userId) => {
    return await repository.markAllNotificationsRead(userId);
};


// Dismiss notification
export const dismissNotification = async (
    userId,
    notificationId
) => {
    const id = validateId(notificationId, "notification ID");

    const result = await repository.dismissNotification(
        userId,
        id
    );

    if (!result) {
        throwError("Notification not found.", 404);
    }

    return result;
};


// Deactivate device
export const removeDeviceToken = async (
    userId,
    input = {}
) => {
    const deviceToken = String(input.device_token || "").trim();

    if (!deviceToken) {
        throwError("Device token is required.");
    }

    const result = await repository.deactivateDeviceToken(
        userId,
        deviceToken
    );

    if (!result) {
        throwError("Active device token not found.", 404);
    }

    return true;
};


// Common function for Weather, Crop, Mandi, Calendar etc.
export const createNotification = async (
    userId,
    input = {}
) => {
    const id = validateId(userId, "user ID");

    const type = String(input.notification_type || "").trim().toLowerCase();
    const category = String(input.category || "").trim().toLowerCase();
    const priority = String(input.priority || "normal").trim().toLowerCase();

    const title = String(input.title || "").trim();
    const message = String(input.message || "").trim();

    if (!allowedTypes.includes(type)) {
        throwError("Invalid notification type.");
    }

    if (!allowedCategories.includes(category)) {
        throwError("Invalid notification category.");
    }

    if (!allowedPriorities.includes(priority)) {
        throwError("Invalid notification priority.");
    }

    if (!title || !message) {
        throwError("Notification title and message are required.");
    }

    if (title.length > 255) {
        throwError("Notification title cannot exceed 255 characters.");
    }

    if (message.length > 10000) {
        throwError("Notification message is too long.");
    }

    return await repository.insertNotification(id, {
        notification_type: type,
        category,
        priority,
        title,
        message,
        action_url: input.action_url,
        metadata: input.metadata,
        source_event_key: input.source_event_key,
        expires_at: input.expires_at
    });
};
