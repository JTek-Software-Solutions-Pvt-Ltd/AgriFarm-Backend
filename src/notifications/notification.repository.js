
import pool from "../config/db.js";

// Register or update device token
export const upsertDeviceToken = async (
    userId,
    deviceToken,
    deviceType,
    deviceName
) => {
    const query = `
        INSERT INTO user_device_tokens (
            user_id,
            device_token,
            device_type,
            device_name,
            is_active,
            last_used_at,
            updated_at
        )
        VALUES ($1, $2, $3, $4, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)

        ON CONFLICT (device_token)
        DO UPDATE SET
            user_id = EXCLUDED.user_id,
            device_type = EXCLUDED.device_type,
            device_name = EXCLUDED.device_name,
            is_active = TRUE,
            last_used_at = CURRENT_TIMESTAMP,
            updated_at = CURRENT_TIMESTAMP

        RETURNING id, user_id, device_type, device_name, is_active;
    `;

    const result = await pool.query(query, [
        userId,
        deviceToken,
        deviceType,
        deviceName || null
    ]);

    return result.rows[0];
};


// Get notifications with filters
export const getNotifications = async (
    userId,
    filters
) => {
    const {
        category,
        unread,
        search,
        limit,
        offset
    } = filters;

    const conditions = [
        "user_id = $1",
        "is_dismissed = FALSE",
        "(expires_at IS NULL OR expires_at > CURRENT_TIMESTAMP)"
    ];

    const values = [userId];

    if (category) {
        values.push(category);
        conditions.push(`category = $${values.length}`);
    }

    if (unread === true) {
        conditions.push("is_read = FALSE");
    }

    if (search) {
        values.push(`%${search}%`);
        conditions.push(
            `(title ILIKE $${values.length} OR message ILIKE $${values.length})`
        );
    }

    const whereClause = conditions.join(" AND ");

    const countQuery = `
        SELECT COUNT(*)::INTEGER AS total
        FROM notifications
        WHERE ${whereClause};
    `;

    const countResult = await pool.query(countQuery, values);

    values.push(limit);
    values.push(offset);

    const listQuery = `
        SELECT
            id,
            notification_type,
            category,
            priority,
            title,
            message,
            action_url,
            metadata,
            is_read,
            read_at,
            created_at,
            expires_at
        FROM notifications
        WHERE ${whereClause}
        ORDER BY created_at DESC, id DESC
        LIMIT $${values.length - 1}
        OFFSET $${values.length};
    `;

    const result = await pool.query(listQuery, values);

    return {
        total: countResult.rows[0].total,
        notifications: result.rows
    };
};


// Get unread notification count
export const getUnreadCount = async (userId) => {
    const query = `
        SELECT COUNT(*)::INTEGER AS unread_count
        FROM notifications
        WHERE user_id = $1
        AND is_read = FALSE
        AND is_dismissed = FALSE
        AND (
            expires_at IS NULL
            OR expires_at > CURRENT_TIMESTAMP
        );
    `;

    const result = await pool.query(query, [userId]);

    return result.rows[0].unread_count;
};


// Mark one notification as read
export const markNotificationRead = async (
    userId,
    notificationId
) => {
    const query = `
        UPDATE notifications
        SET
            is_read = TRUE,
            read_at = COALESCE(read_at, CURRENT_TIMESTAMP)
        WHERE id = $1
        AND user_id = $2
        AND is_dismissed = FALSE
        RETURNING id, is_read, read_at;
    `;

    const result = await pool.query(query, [
        notificationId,
        userId
    ]);

    return result.rows[0] || null;
};


// Mark all notifications as read
export const markAllNotificationsRead = async (userId) => {
    const query = `
        UPDATE notifications
        SET
            is_read = TRUE,
            read_at = CURRENT_TIMESTAMP
        WHERE user_id = $1
        AND is_read = FALSE
        AND is_dismissed = FALSE
        RETURNING id;
    `;

    const result = await pool.query(query, [userId]);

    return result.rowCount;
};


// Dismiss notification
export const dismissNotification = async (
    userId,
    notificationId
) => {
    const query = `
        UPDATE notifications
        SET
            is_dismissed = TRUE,
            dismissed_at = CURRENT_TIMESTAMP
        WHERE id = $1
        AND user_id = $2
        AND is_dismissed = FALSE
        RETURNING id, is_dismissed, dismissed_at;
    `;

    const result = await pool.query(query, [
        notificationId,
        userId
    ]);

    return result.rows[0] || null;
};


// Deactivate device token
export const deactivateDeviceToken = async (
    userId,
    deviceToken
) => {
    const query = `
        UPDATE user_device_tokens
        SET
            is_active = FALSE,
            updated_at = CURRENT_TIMESTAMP
        WHERE user_id = $1
        AND device_token = $2
        AND is_active = TRUE
        RETURNING id;
    `;

    const result = await pool.query(query, [
        userId,
        deviceToken
    ]);

    return result.rowCount;
};


// Internal notification creation
export const insertNotification = async (
    userId,
    data
) => {
    const query = `
        INSERT INTO notifications (
            user_id,
            notification_type,
            category,
            priority,
            title,
            message,
            action_url,
            metadata,
            source_event_key,
            expires_at
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)

        ON CONFLICT (user_id, source_event_key)
        WHERE source_event_key IS NOT NULL
        DO NOTHING

        RETURNING *;
    `;

    const result = await pool.query(query, [
        userId,
        data.notification_type,
        data.category,
        data.priority || "normal",
        data.title,
        data.message,
        data.action_url || null,
        JSON.stringify(data.metadata || {}),
        data.source_event_key || null,
        data.expires_at || null
    ]);

    if (result.rows[0]) {
        return result.rows[0];
    }

    // Return existing notification when duplicate event occurs
    if (data.source_event_key) {
        const existing = await pool.query(
            `SELECT *
             FROM notifications
             WHERE user_id = $1
             AND source_event_key = $2`,
            [userId, data.source_event_key]
        );

        return existing.rows[0] || null;
    }

    return null;
};
