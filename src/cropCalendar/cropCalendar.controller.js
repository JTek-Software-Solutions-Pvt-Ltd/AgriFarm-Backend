import {
    addCalendarTask, listCalendarTasks, deleteCalendarTask
} from "./cropCalendar.service.js";


export const addCalendarTaskController = async (req, res, next) => {
    try {
        const userId = req.user?.userId;

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized user."
            });
        }

        const result = await addCalendarTask(userId, req.body);

        return res.status(201).json({
            success: true,
            message: "Calendar task added successfully.",
            data: result
        });

    } catch (error) {
        next(error);
    }
};

export const listCalendarTasksController = async (req, res, next) => {
    try {
        const userId = req.user?.userId;

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized user."
            });
        }

        const {
            farmId,
            cropId,
            priority,
            fromDate,
            toDate
        } = req.query;

        const validId = (value) =>
            value === undefined ||
            (/^\d+$/.test(value) && Number(value) > 0);

        if (!validId(farmId) || !validId(cropId)) {
            return res.status(400).json({
                success: false,
                message: "farmId and cropId must be positive integers."
            });
        }

        if (priority && !["low", "normal", "high"].includes(priority)) {
            return res.status(400).json({
                success: false,
                message: "Priority must be low, normal, or high."
            });
        }

        const validDate = (value) => {
            if (!value) return true;
            if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

            const date = new Date(`${value}T00:00:00Z`);
            return !Number.isNaN(date.getTime()) &&
                date.toISOString().slice(0, 10) === value;
        };

        if (!validDate(fromDate) || !validDate(toDate)) {
            return res.status(400).json({
                success: false,
                message: "Dates must be valid and use YYYY-MM-DD format."
            });
        }

        if (fromDate && toDate && fromDate > toDate) {
            return res.status(400).json({
                success: false,
                message: "fromDate cannot be later than toDate."
            });
        }

        const data = await listCalendarTasks(userId, {
            farmId,
            cropId,
            priority,
            fromDate,
            toDate
        });

        return res.status(200).json({
            success: true,
            message: "Calendar tasks fetched successfully.",
            total_records: data.length,
            data
        });

    } catch (error) {
        next(error);
    }
};

export const deleteCalendarTaskController = async (req, res) => {
    try {
        const userId = req.user?.userId;
        const { taskId } = req.params;

        const deletedTask = await deleteCalendarTask(userId, taskId);

        return res.status(200).json({
            success: true,
            message: "Calendar task deleted successfully.",
            data: deletedTask
        });

    } catch (error) {
        console.error("Delete Calendar Task Error:", error);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || "Internal server error."
        });
    }
};
