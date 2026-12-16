
import pool from "../config/db.js";

// GET ALL CROPS
export const getAllCrops = async () => {
    const result = await pool.query(
        `SELECT *
         FROM crop
         ORDER BY id ASC`
    );

    return result.rows;
};

// UPDATE CROP
export const updateCrop = async (cropId, cropData) => {

    const allowedFields = {
        name: "name",
        scientific_name: "scientific_name",
        slug: "slug",
        category: "category",
        season: "season",
        crop_details: "crop_details",
        min_days_to_harvest: "min_days_to_harvest",
        max_days_to_harvest: "max_days_to_harvest",
        source_name: "source_name",
        external_crop_id: "external_crop_id",
        crop_status: "crop_status",
        updated_by: "updated_by",
        crop_image: "crop_image"
    };

    const updates = [];
    const values = [];

    for (const [field, column] of Object.entries(allowedFields)) {

        if (cropData[field] !== undefined) {
            values.push(cropData[field]);
            updates.push(`${column} = $${values.length}`);
        }
    }

    if (updates.length === 0) {
        const error = new Error("At least one crop field is required.");
        error.statusCode = 400;
        throw error;
    }

    values.push(cropId);

    const query = `
        UPDATE crop
        SET ${updates.join(", ")},
            updated_at = CURRENT_TIMESTAMP
        WHERE id = $${values.length}
        RETURNING *
    `;

    const result = await pool.query(query, values);

    if (result.rows.length === 0) {
        const error = new Error("Crop not found.");
        error.statusCode = 404;
        throw error;
    }

    return result.rows[0];
};

export const saveUserFarmingDetails = async (userId, input = {}) => {
    const allowedFields = [
        "state_id",
        "district_id",
        "village_id",
        "pincode",
        "crop_variety",
        "cultivation_start_date",
        "expected_harvest_date",
        "farming_type",
        "irrigation_method",
        "soil_type",
        "sowing_method",
        "water_source",
        "farm_holding"
    ];

    const cropId = Number(input.crop_id);

    if (!Number.isInteger(cropId) || cropId <= 0) {
        const error = new Error("Valid crop_id is required.");
        error.statusCode = 400;
        throw error;
    }

    if (!userId || !Number.isInteger(Number(userId))) {
        const error = new Error("Unauthorized user.");
        error.statusCode = 401;
        throw error;
    }

    // Check whether user exists
    const userResult = await pool.query(
        `SELECT id FROM users WHERE id = $1 LIMIT 1`,
        [Number(userId)]
    );

    if (userResult.rows.length === 0) {
        const error = new Error("User not found.");
        error.statusCode = 404;
        throw error;
    }

    // Validate location IDs when supplied
    const stateId = input.state_id;
    const districtId = input.district_id;
    const villageId = input.village_id;

    const validateId = (value, field) => {
        if (
            value !== undefined &&
            value !== null &&
            (!Number.isInteger(Number(value)) || Number(value) <= 0)
        ) {
            const error = new Error(`Valid ${field} is required.`);
            error.statusCode = 400;
            throw error;
        }
    };

    validateId(stateId, "state_id");
    validateId(districtId, "district_id");
    validateId(villageId, "village_id");

    if (districtId !== undefined && districtId !== null) {
        const districtResult = await pool.query(
            `SELECT id, state_id FROM districts WHERE id = $1 AND districts_status = 1`,
            [Number(districtId)]
        );

        if (districtResult.rows.length === 0) {
            const error = new Error("Invalid district_id.");
            error.statusCode = 400;
            throw error;
        }

        if (
            stateId !== undefined &&
            stateId !== null &&
            Number(districtResult.rows[0].state_id) !== Number(stateId)
        ) {
            const error = new Error(
                "The selected district does not belong to the selected state."
            );
            error.statusCode = 400;
            throw error;
        }
    }

    if (villageId !== undefined && villageId !== null) {
        const villageResult = await pool.query(
            `SELECT id, district_id FROM village WHERE id = $1 AND village_status = 1`,
            [Number(villageId)]
        );

        if (villageResult.rows.length === 0) {
            const error = new Error("Invalid village_id.");
            error.statusCode = 400;
            throw error;
        }

        if (
            districtId !== undefined &&
            districtId !== null &&
            Number(villageResult.rows[0].district_id) !== Number(districtId)
        ) {
            const error = new Error(
                "The selected village does not belong to the selected district."
            );
            error.statusCode = 400;
            throw error;
        }
    }

    if (input.pincode !== undefined && input.pincode !== null) {
        if (!/^[1-9][0-9]{5}$/.test(String(input.pincode).trim())) {
            const error = new Error("Valid 6-digit pincode is required.");
            error.statusCode = 400;
            throw error;
        }
    }

    // Identify fields supplied by the request
    const suppliedFields = allowedFields.filter(
        field =>
            Object.prototype.hasOwnProperty.call(input, field) &&
            input[field] !== undefined
    );

    const columns = ["user_id", "crop_id", ...suppliedFields];

    const values = [
        Number(userId),
        cropId,
        ...suppliedFields.map(field => {
            if (["state_id", "district_id", "village_id"].includes(field)) {
                return input[field] === null ? null : Number(input[field]);
            }

            if (field === "pincode" && input[field] !== null) {
                return String(input[field]).trim();
            }

            return input[field];
        })
    ];

    const placeholders = values.map(
        (_, index) => `$${index + 1}`
    );

    const conflictUpdates = suppliedFields.map(
        field => `${field} = EXCLUDED.${field}`
    );

    conflictUpdates.push("updated_at = CURRENT_TIMESTAMP");

    const query = `
        INSERT INTO user_farming_details (
            ${columns.join(", ")}
        )
        VALUES (${placeholders.join(", ")})
        ON CONFLICT (user_id, crop_id)
        DO UPDATE SET
            ${conflictUpdates.join(", ")}
        RETURNING *
    `;

    const result = await pool.query(query, values);

    return result.rows[0];
};

export const addFarm = async (userId, farmData) => {
    const farmName = String(farmData.farm_name ?? "").trim();

    // 1. Validate farm name
    if (!farmName) {
        const error = new Error("Farm name is required.");
        error.statusCode = 400;
        throw error;
    }

    if (farmName.length > 150) {
        const error = new Error(
            "Farm name cannot exceed 150 characters."
        );
        error.statusCode = 400;
        throw error;
    }

    // 2. Validate user
    const userResult = await pool.query(
        `SELECT id
         FROM users
         WHERE id = $1
         LIMIT 1`,
        [userId]
    );

    if (userResult.rows.length === 0) {
        const error = new Error("User not found.");
        error.statusCode = 404;
        throw error;
    }

    // 3. Insert farm
    const result = await pool.query(
        `INSERT INTO public.farm (
            user_id,
            farm_name,
            farm_status,
            created_by,
            updated_by,
            created_at,
            updated_at
        )
        VALUES ($1, $2, 1, $1, $1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        RETURNING
            id,
            user_id,
            farm_name,
            farm_status,
            created_by,
            updated_by,
            created_at,
            updated_at`,
        [userId, farmName]
    );

    return result.rows[0];
};

export const getUserFarmingDetails = async (userId) => {
    const query = `
        SELECT
            ufd.id AS farming_details_id,
            ufd.user_id,

            ufd.crop_id,
            c.name AS crop_name,

            ufd.state_id,
            s.name AS state,

            ufd.district_id,
            d.name AS district,

            ufd.village_id,
            v.name AS village,

            ufd.pincode,

            ufd.farm_holding,
            u.farm_holding_unit,

            ufd.crop_variety,
            ufd.cultivation_start_date,
            ufd.expected_harvest_date,
            ufd.farming_type,
            ufd.irrigation_method,
            ufd.soil_type,
            ufd.sowing_method,
            ufd.water_source

        FROM user_farming_details ufd

        INNER JOIN users u
            ON u.id = ufd.user_id

        LEFT JOIN crop c
            ON c.id = ufd.crop_id

        LEFT JOIN state s
            ON s.id = ufd.state_id

        LEFT JOIN districts d
            ON d.id = ufd.district_id

        LEFT JOIN village v
            ON v.id = ufd.village_id

        WHERE ufd.user_id = $1

        ORDER BY ufd.id ASC
    `;

    const result = await pool.query(query, [userId]);

    return {
        farm_holding_unit: result.rows[0]?.farm_holding_unit || "Acre",

        farming_details: result.rows.map(row => ({
            farming_details_id: row.farming_details_id,

            crop_id: row.crop_id,
            crop_name: row.crop_name,

            state_id: row.state_id,
            state: row.state,

            district_id: row.district_id,
            district: row.district,

            village_id: row.village_id,
            village: row.village,

            pincode: row.pincode,

            farm_holding: row.farm_holding,

            crop_variety: row.crop_variety,
            cultivation_start_date: row.cultivation_start_date,
            expected_harvest_date: row.expected_harvest_date,
            farming_type: row.farming_type,
            irrigation_method: row.irrigation_method,
            soil_type: row.soil_type,
            sowing_method: row.sowing_method,
            water_source: row.water_source
        }))
    };
};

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

            ct.due_date,
            ct.due_time,
            ct.reminder_date,

            ct.created_at,
            ct.updated_at

        FROM public.calendar_task ct

        LEFT JOIN public.farm f
            ON f.id = ct.farm_id

        LEFT JOIN public.crop c
            ON c.id = ct.crop_id

        WHERE ct.user_id = $1
          AND ($2::INTEGER IS NULL OR ct.farm_id = $2)
          AND ($3::INTEGER IS NULL OR ct.crop_id = $3)
          AND ($4::VARCHAR IS NULL OR ct.priority = $4)
          AND ($5::DATE IS NULL OR ct.due_date >= $5)
          AND ($6::DATE IS NULL OR ct.due_date <= $6)

        ORDER BY ct.due_date ASC, ct.due_time ASC NULLS LAST, ct.id DESC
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
