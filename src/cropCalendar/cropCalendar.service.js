import pool from "../config/db.js";

export const addCalendarTask = async (userId, taskData = {}) => {
    const {
        farmId,
        cropId,
        title,
        category,
        priority = "normal",
        due_date,
        due_time = null,
        reminder_date = null
    } = taskData;

    const throwError = (message, statusCode = 400) => {
        const error = new Error(message);
        error.statusCode = statusCode;
        throw error;
    };

    // Validate required fields
    if (!farmId || !Number.isInteger(Number(farmId)) || Number(farmId) <= 0) {
        throwError("Valid farmId is required.");
    }

    if (!cropId || !Number.isInteger(Number(cropId)) || Number(cropId) <= 0) {
        throwError("Valid cropId is required.");
    }

    if (!title || !title.trim()) {
        throwError("Task title is required.");
    }

    if (!category || !category.trim()) {
        throwError("Task category is required.");
    }

    if (!due_date || !/^\d{4}-\d{2}-\d{2}$/.test(due_date)) {
        throwError("Valid due_date is required in YYYY-MM-DD format.");
    }

    if (due_time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(due_time)) {
        throwError("Invalid due_time. Use HH:mm format.");
    }

    if (reminder_date && !/^\d{4}-\d{2}-\d{2}$/.test(reminder_date)) {
        throwError("Invalid reminder_date. Use YYYY-MM-DD format.");
    }

    const allowedPriorities = ["low", "normal", "high"];

    if (!allowedPriorities.includes(priority)) {
        throwError("Priority must be low, normal, or high.");
    }

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        // Verify that the farm belongs to this user
        const farmResult = await client.query(
            `SELECT id
             FROM public.farm
             WHERE id = $1
               AND user_id = $2
               AND farm_status = 1`,
            [Number(farmId), userId]
        );

        if (farmResult.rows.length === 0) {
            throwError("Farm not found or does not belong to this user.", 404);
        }

        // Insert calendar task
        const taskQuery = `
            INSERT INTO public.calendar_task (
                user_id,
                farm_id,
                crop_id,
                title,
                category,
                priority,
                due_date,
                due_time,
                reminder_date,
                created_at,
                updated_at
            )
            VALUES (
                $1, $2, $3, $4, $5, $6, $7, $8, $9,
                CURRENT_TIMESTAMP,
                CURRENT_TIMESTAMP
            )
            RETURNING *
        `;

        const taskValues = [
            userId,
            Number(farmId),
            Number(cropId),
            title.trim(),
            category.trim(),
            priority,
            due_date,
            due_time,
            reminder_date
        ];

        const taskResult = await client.query(taskQuery, taskValues);

        const task = taskResult.rows[0];

        // Create notification for the newly added calendar task
        const notificationQuery = `
            INSERT INTO public.notifications (
                user_id,
                notification_type,
                category,
                priority,
                title,
                message,
                action_url,
                metadata,
                source_event_key,
                created_at
            )
            VALUES (
                $1, $2, $3, $4, $5, $6, $7, $8, $9,
                CURRENT_TIMESTAMP
            )
            RETURNING *
        `;

        const notificationMessage =
            `Your calendar task "${task.title}" has been added. Due date: ${task.due_date}.`;

        const notificationValues = [
            userId,
            "reminder",
            "calendar",
            priority,
            "Calendar task added",
            notificationMessage,
            "/calendar",
            JSON.stringify({
                calendar_task_id: task.id,
                farm_id: task.farm_id,
                crop_id: task.crop_id,
                due_date: task.due_date,
                due_time: task.due_time,
                reminder_date: task.reminder_date
            }),
            `calendar_task:${task.id}:created`
        ];

        const notificationResult = await client.query(
            notificationQuery,
            notificationValues
        );

        await client.query("COMMIT");

        return {
            task,
            notification: notificationResult.rows[0]
        };

    } catch (error) {
        await client.query("ROLLBACK");
        throw error;

    } finally {
        client.release();
    }
};

export const listCalendarTasks = async (userId, filters = {}) => {
    const {
        farmId = null,
        cropId = null,
        priority = null,
        fromDate = null,
        toDate = null
    } = filters;

    const query = `
        SELECT
            ct.id AS task_id,
            ct.user_id,

            ct.farm_id,
            f.farm_name,

            ct.crop_id,
            c.name AS crop_name,

            ct.title,
            ct.category,
            ct.priority,
            ct.task_status,
            ct.due_date,
            ct.due_time,
            ct.reminder_date,

            ct.created_at,
            ct.updated_at

        FROM public.calendar_task ct

        INNER JOIN public.farm f
            ON f.id = ct.farm_id
            AND f.user_id = ct.user_id
            AND f.farm_status = 1

        LEFT JOIN public.crop c
            ON c.id = ct.crop_id

        WHERE ct.user_id = $1
          AND ct.task_status <> 2
          AND ($2::INTEGER IS NULL OR ct.farm_id = $2)
          AND ($3::INTEGER IS NULL OR ct.crop_id = $3)
          AND ($4::VARCHAR IS NULL OR ct.priority = $4)
          AND ($5::DATE IS NULL OR ct.due_date >= $5)
          AND ($6::DATE IS NULL OR ct.due_date <= $6)

        ORDER BY
            ct.due_date ASC,
            ct.due_time ASC NULLS LAST,
            ct.id DESC
    `;

    const values = [
        userId,
        farmId ? Number(farmId) : null,
        cropId ? Number(cropId) : null,
        priority || null,
        fromDate || null,
        toDate || null
    ];

    const result = await pool.query(query, values);

    return result.rows;
};


export const deleteCalendarTask = async (userId, taskId) => {
    const userIdNumber = Number(userId);
    const taskIdNumber = Number(taskId);

    if (!Number.isInteger(userIdNumber) || userIdNumber <= 0) {
        const error = new Error("Unauthorized user.");
        error.statusCode = 401;
        throw error;
    }

    if (!Number.isInteger(taskIdNumber) || taskIdNumber <= 0) {
        const error = new Error("Valid taskId is required.");
        error.statusCode = 400;
        throw error;
    }

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        // Soft delete calendar task
        const query = `
            UPDATE public.calendar_task
            SET
                task_status = 2,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = $1
              AND user_id = $2
              AND task_status <> 2
            RETURNING
                id AS task_id,
                user_id,
                farm_id,
                crop_id,
                title,
                category,
                priority,
                due_date,
                due_time,
                reminder_date,
                task_status,
                updated_at
        `;

        const result = await client.query(query, [
            taskIdNumber,
            userIdNumber
        ]);

        if (result.rows.length === 0) {
            const error = new Error(
                "Calendar task not found or already deleted."
            );
            error.statusCode = 404;
            throw error;
        }

        const task = result.rows[0];

        // Dismiss the notification associated with this calendar task
        await client.query(
            `
            UPDATE public.notifications
            SET
                is_dismissed = TRUE,
                dismissed_at = CURRENT_TIMESTAMP
            WHERE user_id = $1
              AND category = 'calendar'
              AND metadata->>'calendar_task_id' = $2
              AND is_dismissed = FALSE
            `,
            [userIdNumber, String(taskIdNumber)]
        );

        await client.query("COMMIT");

        return task;

    } catch (error) {
        await client.query("ROLLBACK");
        throw error;

    } finally {
        client.release();
    }
};

