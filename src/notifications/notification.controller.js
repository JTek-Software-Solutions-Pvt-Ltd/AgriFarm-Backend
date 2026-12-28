
import * as notificationService from "../notifications/notification.service.js";

export const registerDevice = async (req, res, next) => {
    try {
        const result = await notificationService.registerDevice(
            req.user.userId,
            req.body
        );

        return res.status(200).json({
            success: true,
            message: "Device registered successfully.",
            data: result
        });

    } catch (error) {
        next(error);
    }
};


export const getNotificationList = async (req, res, next) => {
    try {
        const result = await notificationService.getNotificationList(
            req.user.userId,
            req.query
        );

        return res.status(200).json({
            success: true,
            message: "Notifications retrieved successfully.",
            data: result
        });

    } catch (error) {
        next(error);
    }
};


export const getUnreadCount = async (req, res, next) => {
    try {
        const result =
            await notificationService.getUnreadNotificationCount(
                req.user.userId
            );

        return res.status(200).json({
            success: true,
            message: "Unread notification count retrieved successfully.",
            data: {
                unreadCount: result
            }
        });

    } catch (error) {
        next(error);
    }
};


export const markAsRead = async (req, res, next) => {
    try {
        const result = await notificationService.markAsRead(
            req.user.userId,
            req.params.id
        );

        return res.status(200).json({
            success: true,
            message: "Notification marked as read.",
            data: result
        });

    } catch (error) {
        next(error);
    }
};


export const markAllAsRead = async (req, res, next) => {
    try {
        const result = await notificationService.markAllAsRead(
            req.user.userId
        );

        return res.status(200).json({
            success: true,
            message: "All notifications marked as read.",
            data: {
                updatedCount: result
            }
        });

    } catch (error) {
        next(error);
    }
};


export const dismissNotification = async (req, res, next) => {
    try {
        const result = await notificationService.dismissNotification(
            req.user.userId,
            req.params.id
        );

        return res.status(200).json({
            success: true,
            message: "Notification dismissed successfully.",
            data: result
        });

    } catch (error) {
        next(error);
    }
};


export const removeDeviceToken = async (req, res, next) => {
    try {
        await notificationService.removeDeviceToken(
            req.user.userId,
            req.body
        );

        return res.status(200).json({
            success: true,
            message: "Device token deactivated successfully."
        });

    } catch (error) {
        next(error);
    }
};
