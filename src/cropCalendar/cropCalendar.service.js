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

    // Validate required fields
    if (!farmId || !Number.isInteger(Number(farmId)) || Number(farmId) <= 0) {
        const error = new Error("Valid farmId is required.");
        error.statusCode = 400;
        throw error;
    }

    if (!cropId || !Number.isInteger(Number(cropId)) || Number(cropId) <= 0) {
        const error = new Error("Valid cropId is required.");
        error.statusCode = 400;
        throw error;
    }

    if (!title || !title.trim()) {
        const error = new Error("Task title is required.");
        error.statusCode = 400;
        throw error;
    }

    if (!category || !category.trim()) {
        const error = new Error("Task category is required.");
        error.statusCode = 400;
        throw error;
    }

    if (!due_date || !/^\d{4}-\d{2}-\d{2}$/.test(due_date)) {
        const error = new Error("Valid due_date is required in YYYY-MM-DD format.");
        error.statusCode = 400;
        throw error;
    }

    if (due_time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(due_time)) {
        const error = new Error("Invalid due_time. Use HH:mm format.");
        error.statusCode = 400;
        throw error;
    }

    if (reminder_date && !/^\d{4}-\d{2}-\d{2}$/.test(reminder_date)) {
        const error = new Error("Invalid reminder_date. Use YYYY-MM-DD format.");
        error.statusCode = 400;
        throw error;
    }

    const allowedPriorities = ["low", "normal", "high"];

    if (!allowedPriorities.includes(priority)) {
        const error = new Error("Priority must be low, normal, or high.");
        error.statusCode = 400;
        throw error;
    }

    // Verify that the farm belongs to this user
    const farmResult = await pool.query(
        `SELECT id
         FROM public.farm
         WHERE id = $1
           AND user_id = $2
           AND farm_status = 1`,
        [Number(farmId), userId]
    );

    if (farmResult.rows.length === 0) {
        const error = new Error("Farm not found or does not belong to this user.");
        error.statusCode = 404;
        throw error;
    }

    // Insert calendar task
    const query = `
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

    const values = [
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

    const result = await pool.query(query, values);

    return result.rows[0];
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

    const result = await pool.query(query, [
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

    return result.rows[0];
};
