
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
        "farm_holding",
        "agriculture_year",
        "season",
        "primary_crop",
        "crop_category"
    ];

    const userIdNumber = Number(userId);
    const farmId = Number(input.farm_id);
    const cropId = Number(input.crop_id);

    const throwError = (message, statusCode = 400) => {
        const error = new Error(message);
        error.statusCode = statusCode;
        throw error;
    };

    // Validate authenticated user
    if (!Number.isInteger(userIdNumber) || userIdNumber <= 0) {
        throwError("Unauthorized user.", 401);
    }

    // Validate farm_id
    if (!Number.isInteger(farmId) || farmId <= 0) {
        throwError("Valid farm_id is required.");
    }

    // Validate crop_id
    if (!Number.isInteger(cropId) || cropId <= 0) {
        throwError("Valid crop_id is required.");
    }

    // Check whether user exists
    const userResult = await pool.query(
        `SELECT id
         FROM public.users
         WHERE id = $1
         LIMIT 1`,
        [userIdNumber]
    );

    if (userResult.rows.length === 0) {
        throwError("User not found.", 404);
    }

    // Check whether the farm belongs to this user and is active
    const farmResult = await pool.query(
        `SELECT id
         FROM public.farm
         WHERE id = $1
           AND user_id = $2
           AND farm_status = 1
         LIMIT 1`,
        [farmId, userIdNumber]
    );

    if (farmResult.rows.length === 0) {
        throwError(
            "Invalid farm_id. Farm not found or does not belong to this user."
        );
    }

    // Validate location IDs
    const stateId = input.state_id;
    const districtId = input.district_id;
    const villageId = input.village_id;

    const validateId = (value, field) => {
        if (
            value !== undefined &&
            value !== null &&
            (!Number.isInteger(Number(value)) || Number(value) <= 0)
        ) {
            throwError(`Valid ${field} is required.`);
        }
    };

    validateId(stateId, "state_id");
    validateId(districtId, "district_id");
    validateId(villageId, "village_id");

    // Validate state when supplied
    if (stateId !== undefined && stateId !== null) {
        const stateResult = await pool.query(
            `SELECT id
             FROM public.state
             WHERE id = $1
               AND state_status = 1
             LIMIT 1`,
            [Number(stateId)]
        );

        if (stateResult.rows.length === 0) {
            throwError("Invalid state_id.");
        }
    }

    // Validate district and its state relationship
    if (districtId !== undefined && districtId !== null) {
        const districtResult = await pool.query(
            `SELECT id, state_id
             FROM public.districts
             WHERE id = $1
               AND districts_status = 1
             LIMIT 1`,
            [Number(districtId)]
        );

        if (districtResult.rows.length === 0) {
            throwError("Invalid district_id.");
        }

        if (
            stateId !== undefined &&
            stateId !== null &&
            Number(districtResult.rows[0].state_id) !== Number(stateId)
        ) {
            throwError(
                "The selected district does not belong to the selected state."
            );
        }
    }

    // Validate village and its district relationship
    if (villageId !== undefined && villageId !== null) {
        const villageResult = await pool.query(
            `SELECT id, district_id
             FROM public.village
             WHERE id = $1
               AND village_status = 1
             LIMIT 1`,
            [Number(villageId)]
        );

        if (villageResult.rows.length === 0) {
            throwError("Invalid village_id.");
        }

        if (
            districtId !== undefined &&
            districtId !== null &&
            Number(villageResult.rows[0].district_id) !== Number(districtId)
        ) {
            throwError(
                "The selected village does not belong to the selected district."
            );
        }
    }

    // Validate pincode
    if (input.pincode !== undefined && input.pincode !== null) {
        if (!/^[1-9][0-9]{5}$/.test(String(input.pincode).trim())) {
            throwError("Valid 6-digit pincode is required.");
        }
    }

    // Validate crop-specific farm holding
    if (input.farm_holding !== undefined && input.farm_holding !== null) {
        const farmHolding = Number(input.farm_holding);

        if (!Number.isFinite(farmHolding) || farmHolding < 0) {
            throwError(
                "farm_holding must be a valid non-negative number."
            );
        }
    }

    // Validate agriculture_year (e.g. 2025-26)
    if (
        input.agriculture_year !== undefined &&
        input.agriculture_year !== null
    ) {
        const agricultureYear = String(input.agriculture_year).trim();

        if (!/^(\d{4})-(\d{2})$/.test(agricultureYear)) {
            throwError(
                "Valid agriculture_year is required (e.g. 2025-26)."
            );
        }

        const [startYear, endYear] = agricultureYear.split("-").map(Number);

        if (endYear !== (startYear + 1) % 100) {
            throwError(
                "Invalid agriculture_year. Expected consecutive years."
            );
        }
    }

    // Validate season
    if (input.season !== undefined && input.season !== null) {
        const season = String(input.season).trim().toLowerCase();

        if (!["rabi", "kharif"].includes(season)) {
            throwError("season must be either rabi or kharif.");
        }
    }

    // Validate primary_crop
    if (input.primary_crop !== undefined && input.primary_crop !== null) {
        const primaryCrop = Number(input.primary_crop);

        if (![0, 1].includes(primaryCrop)) {
            throwError("primary_crop must be either 0 or 1.");
        }
    }

    // Validate crop_category
    if (
        input.crop_category !== undefined &&
        input.crop_category !== null
    ) {
        if (
            typeof input.crop_category !== "string" ||
            !input.crop_category.trim()
        ) {
            throwError("Valid crop_category is required.");
        }
    }

    // Identify fields supplied by the request
    const suppliedFields = allowedFields.filter(
        field =>
            Object.prototype.hasOwnProperty.call(input, field) &&
            input[field] !== undefined
    );

    const columns = [
        "user_id",
        "farm_id",
        "crop_id",
        ...suppliedFields
    ];

    // Convert values according to their field types
    const values = [
        userIdNumber,
        farmId,
        cropId,
        ...suppliedFields.map(field => {
            const value = input[field];

            if (value === null) {
                return null;
            }

            if (
                ["state_id", "district_id", "village_id", "primary_crop"]
                    .includes(field)
            ) {
                return Number(value);
            }

            if (field === "pincode") {
                return String(value).trim();
            }

            if (field === "farm_holding") {
                return Number(value);
            }

            if (field === "agriculture_year") {
                return String(value).trim();
            }

            if (field === "season") {
                return String(value).trim().toLowerCase();
            }

            if (field === "crop_category") {
                return String(value).trim();
            }

            return value;
        })
    ];

    const placeholders = values.map(
        (_, index) => `$${index + 1}`
    );

    const conflictUpdates = [
        "farm_id = EXCLUDED.farm_id",
        ...suppliedFields.map(
            field => `${field} = EXCLUDED.${field}`
        ),
        "updated_at = CURRENT_TIMESTAMP"
    ];

    const query = `
        INSERT INTO public.user_farming_details (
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

export const updateUserFarmingDetails = async (
    userId,
    farmingDetailsId,
    input = {}
) => {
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
        "farm_holding",
        "agriculture_year",
        "season",
        "primary_crop",
        "crop_category"
    ];

    const userIdNumber = Number(userId);
    const detailsIdNumber = Number(farmingDetailsId);

    const throwError = (message, statusCode = 400) => {
        const error = new Error(message);
        error.statusCode = statusCode;
        throw error;
    };

    if (!Number.isInteger(userIdNumber) || userIdNumber <= 0) {
        throwError("Unauthorized user.", 401);
    }

    if (!Number.isInteger(detailsIdNumber) || detailsIdNumber <= 0) {
        throwError("Valid farmingDetailsId is required.");
    }

    const suppliedFields = allowedFields.filter(
        field =>
            Object.prototype.hasOwnProperty.call(input, field) &&
            input[field] !== undefined
    );

    if (suppliedFields.length === 0) {
        throwError("At least one field is required to update.");
    }

    // Verify farming details ownership and active farm
    const existingResult = await pool.query(
        `SELECT ufd.id
         FROM public.user_farming_details ufd
         INNER JOIN public.farm f
             ON f.id = ufd.farm_id
            AND f.user_id = ufd.user_id
            AND f.farm_status = 1
         WHERE ufd.id = $1
           AND ufd.user_id = $2
         LIMIT 1`,
        [detailsIdNumber, userIdNumber]
    );

    if (existingResult.rows.length === 0) {
        throwError("Farming details not found or farm is inactive.", 404);
    }

    const validateId = (value, field) => {
        if (
            value !== null &&
            (!Number.isInteger(Number(value)) || Number(value) <= 0)
        ) {
            throwError(`Valid ${field} is required.`);
        }
    };

    const stateId = input.state_id;
    const districtId = input.district_id;
    const villageId = input.village_id;

    // Validate state
    if (stateId !== undefined && stateId !== null) {
        validateId(stateId, "state_id");

        const result = await pool.query(
            `SELECT id FROM public.state
             WHERE id = $1 AND state_status = 1`,
            [Number(stateId)]
        );

        if (result.rows.length === 0) {
            throwError("Invalid state_id.");
        }
    }

    // Validate district
    if (districtId !== undefined && districtId !== null) {
        validateId(districtId, "district_id");

        const result = await pool.query(
            `SELECT id, state_id FROM public.districts
             WHERE id = $1 AND districts_status = 1`,
            [Number(districtId)]
        );

        if (result.rows.length === 0) {
            throwError("Invalid district_id.");
        }

        if (
            stateId !== undefined &&
            stateId !== null &&
            Number(result.rows[0].state_id) !== Number(stateId)
        ) {
            throwError(
                "The selected district does not belong to the selected state."
            );
        }
    }

    // Validate village
    if (villageId !== undefined && villageId !== null) {
        validateId(villageId, "village_id");

        const result = await pool.query(
            `SELECT id, district_id FROM public.village
             WHERE id = $1 AND village_status = 1`,
            [Number(villageId)]
        );

        if (result.rows.length === 0) {
            throwError("Invalid village_id.");
        }

        if (
            districtId !== undefined &&
            districtId !== null &&
            Number(result.rows[0].district_id) !== Number(districtId)
        ) {
            throwError(
                "The selected village does not belong to the selected district."
            );
        }
    }

    // Validate pincode
    if (input.pincode !== undefined && input.pincode !== null) {
        if (!/^[1-9][0-9]{5}$/.test(String(input.pincode).trim())) {
            throwError("Valid 6-digit pincode is required.");
        }
    }

    // Validate farm holding
    if (input.farm_holding !== undefined && input.farm_holding !== null) {
        const holding = Number(input.farm_holding);

        if (!Number.isFinite(holding) || holding < 0) {
            throwError(
                "farm_holding must be a valid non-negative number."
            );
        }
    }

    // Validate agriculture year (YYYY-YY)
    if (
        input.agriculture_year !== undefined &&
        input.agriculture_year !== null
    ) {
        const agricultureYear = String(input.agriculture_year).trim();
        const match = agricultureYear.match(/^(\d{4})-(\d{2})$/);

        if (!match) {
            throwError(
                "agriculture_year must be in YYYY-YY format, e.g. 2026-27."
            );
        }

        const startYear = Number(match[1]);
        const endYear = Number(match[2]);

        if (endYear !== (startYear + 1) % 100) {
            throwError(
                "Invalid agriculture_year. The ending year must be consecutive."
            );
        }
    }

    // Validate season
    if (input.season !== undefined && input.season !== null) {
        const season = String(input.season).trim().toLowerCase();

        if (!["rabi", "kharif"].includes(season)) {
            throwError("season must be either rabi or kharif.");
        }
    }

    // Validate primary crop
    if (
        input.primary_crop !== undefined &&
        input.primary_crop !== null
    ) {
        const primaryCrop = Number(input.primary_crop);

        if (![0, 1].includes(primaryCrop)) {
            throwError("primary_crop must be 0 or 1.");
        }
    }

    // Validate crop category
    if (
        input.crop_category !== undefined &&
        input.crop_category !== null
    ) {
        if (!String(input.crop_category).trim()) {
            throwError("crop_category cannot be empty.");
        }
    }

    // Build dynamic UPDATE query
    const values = [];
    const setClauses = [];

    suppliedFields.forEach(field => {
        let value = input[field];

        if (
            ["state_id", "district_id", "village_id", "primary_crop"].includes(field) &&
            value !== null
        ) {
            value = Number(value);
        }

        if (field === "pincode" && value !== null) {
            value = String(value).trim();
        }

        if (field === "farm_holding" && value !== null) {
            value = Number(value);
        }

        if (field === "agriculture_year" && value !== null) {
            value = String(value).trim();
        }

        if (field === "season" && value !== null) {
            value = String(value).trim().toLowerCase();
        }

        if (field === "crop_category" && value !== null) {
            value = String(value).trim();
        }

        values.push(value);
        setClauses.push(`${field} = $${values.length}`);
    });

    values.push(detailsIdNumber);
    const detailsIdParam = `$${values.length}`;

    values.push(userIdNumber);
    const userIdParam = `$${values.length}`;

    const query = `
        UPDATE public.user_farming_details
        SET
            ${setClauses.join(", ")},
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ${detailsIdParam}
          AND user_id = ${userIdParam}
        RETURNING *
    `;

    const result = await pool.query(query, values);

    if (result.rows.length === 0) {
        throwError("Unable to update farming details.", 404);
    }

    return result.rows[0];
};

export const getUserFarmingDetails = async (userId) => {
    const query = `
        SELECT
            ufd.id AS farming_details_id,
            ufd.user_id,

            ufd.farm_id,
            f.farm_name,
            f.farm_holding AS total_farm_holding,
            f.farm_holding_unit,

            ufd.crop_id,
            c.name AS crop_name,

            ufd.state_id,
            s.name AS state,

            ufd.district_id,
            d.name AS district,

            ufd.village_id,
            v.name AS village,

            ufd.pincode,

            ufd.farm_holding AS crop_farm_holding,

            ufd.crop_variety,
            ufd.cultivation_start_date,
            ufd.expected_harvest_date,
            ufd.farming_type,
            ufd.irrigation_method,
            ufd.soil_type,
            ufd.sowing_method,
            ufd.water_source,

            -- New agriculture and crop classification fields
            ufd.agriculture_year,
            ufd.season,
            ufd.primary_crop,
            ufd.crop_category

        FROM public.user_farming_details ufd

        LEFT JOIN public.farm f
            ON f.id = ufd.farm_id
           AND f.user_id = ufd.user_id

        LEFT JOIN public.crop c
            ON c.id = ufd.crop_id

        LEFT JOIN public.state s
            ON s.id = ufd.state_id

        LEFT JOIN public.districts d
            ON d.id = ufd.district_id

        LEFT JOIN public.village v
            ON v.id = ufd.village_id

        WHERE ufd.user_id = $1
          AND ufd.farming_status = 1

        ORDER BY ufd.id ASC
    `;

    const result = await pool.query(query, [userId]);

    return {
        farming_details: result.rows.map(row => ({
            farming_details_id: row.farming_details_id,

            farm_id: row.farm_id,
            farm_name: row.farm_name,
            total_farm_holding: row.total_farm_holding,
            farm_holding_unit: row.farm_holding_unit,

            crop_id: row.crop_id,
            crop_name: row.crop_name,

            state_id: row.state_id,
            state: row.state,

            district_id: row.district_id,
            district: row.district,

            village_id: row.village_id,
            village: row.village,

            pincode: row.pincode,

            farm_holding: row.crop_farm_holding,

            crop_variety: row.crop_variety,
            cultivation_start_date: row.cultivation_start_date,
            expected_harvest_date: row.expected_harvest_date,
            farming_type: row.farming_type,
            irrigation_method: row.irrigation_method,
            soil_type: row.soil_type,
            sowing_method: row.sowing_method,
            water_source: row.water_source,

            // New fields
            agriculture_year: row.agriculture_year,
            season: row.season,
            primary_crop: row.primary_crop,
            crop_category: row.crop_category
        }))
    };
};

export const deleteUserFarmingDetails = async (
    userId,
    farmingDetailsId
) => {
    const userIdNumber = Number(userId);
    const detailsIdNumber = Number(farmingDetailsId);

    const throwError = (message, statusCode = 400) => {
        const error = new Error(message);
        error.statusCode = statusCode;
        throw error;
    };

    if (!Number.isInteger(userIdNumber) || userIdNumber <= 0) {
        throwError("Unauthorized user.", 401);
    }

    if (!Number.isInteger(detailsIdNumber) || detailsIdNumber <= 0) {
        throwError("Valid farmingDetailsId is required.");
    }

    const query = `
        UPDATE public.user_farming_details
        SET
            farming_status = 2,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = $1
          AND user_id = $2
          AND farming_status = 1
        RETURNING
            id,
            user_id,
            farm_id,
            crop_id,
            farming_status,
            updated_at
    `;

    const result = await pool.query(query, [
        detailsIdNumber,
        userIdNumber
    ]);

    if (result.rows.length === 0) {
        throwError(
            "Farming details not found or already deleted.",
            404
        );
    }

    return result.rows[0];
};

export const addFarm = async (userId, farmData = {}) => {
    const farmName = String(farmData.farm_name ?? "").trim();

    const farmHolding =
        farmData.farm_holding === undefined ||
        farmData.farm_holding === null ||
        farmData.farm_holding === ""
            ? null
            : Number(farmData.farm_holding);

    const farmHoldingUnit = String(
        farmData.farm_holding_unit ?? "Acre"
    ).trim();

    // 1. Validate farm name
    if (!farmName) {
        const error = new Error("Farm name is required.");
        error.statusCode = 400;
        throw error;
    }

    if (farmName.length > 150) {
        const error = new Error("Farm name cannot exceed 150 characters.");
        error.statusCode = 400;
        throw error;
    }

    // 2. Validate farm holding
    if (
        farmHolding !== null &&
        (!Number.isFinite(farmHolding) || farmHolding < 0)
    ) {
        const error = new Error(
            "Farm holding must be a valid non-negative number."
        );
        error.statusCode = 400;
        throw error;
    }

    // 3. Validate measurement unit
    if (!["Acre", "Guntha"].includes(farmHoldingUnit)) {
        const error = new Error(
            "Farm holding unit must be Acre or Guntha."
        );
        error.statusCode = 400;
        throw error;
    }

    // 4. Validate user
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

    // 5. Insert farm
    const result = await pool.query(
        `INSERT INTO public.farm (
            user_id,
            farm_name,
            farm_holding,
            farm_holding_unit,
            farm_status,
            created_by,
            updated_by,
            created_at,
            updated_at
        )
        VALUES (
            $1, $2, $3, $4, 1, $1, $1,
            CURRENT_TIMESTAMP,
            CURRENT_TIMESTAMP
        )
        RETURNING
            id,
            user_id,
            farm_name,
            farm_holding,
            farm_holding_unit,
            farm_status,
            created_by,
            updated_by,
            created_at,
            updated_at`,
        [
            userId,
            farmName,
            farmHolding,
            farmHoldingUnit
        ]
    );

    return result.rows[0];
};

export const updateFarm = async (userId, farmId, farmData = {}) => {
    const userIdNumber = Number(userId);
    const farmIdNumber = Number(farmId);

    const throwError = (message, statusCode = 400) => {
        const error = new Error(message);
        error.statusCode = statusCode;
        throw error;
    };

    // 1. Validate user and farm IDs
    if (!Number.isInteger(userIdNumber) || userIdNumber <= 0) {
        throwError("Unauthorized user.", 401);
    }

    if (!Number.isInteger(farmIdNumber) || farmIdNumber <= 0) {
        throwError("Valid farmId is required.");
    }

    // 2. Allow only these fields to be updated
    const allowedFields = [
        "farm_name",
        "farm_holding",
        "farm_holding_unit"
    ];

    const suppliedFields = allowedFields.filter(
        field =>
            Object.prototype.hasOwnProperty.call(farmData, field) &&
            farmData[field] !== undefined
    );

    if (suppliedFields.length === 0) {
        throwError("At least one field is required to update the farm.");
    }

    const updates = [];
    const values = [];

    // 3. Validate and prepare farm name
    if (suppliedFields.includes("farm_name")) {
        const farmName = String(farmData.farm_name ?? "").trim();

        if (!farmName) {
            throwError("Farm name is required.");
        }

        if (farmName.length > 150) {
            throwError("Farm name cannot exceed 150 characters.");
        }

        values.push(farmName);
        updates.push(`farm_name = $${values.length}`);
    }

    // 4. Validate and prepare farm holding
    if (suppliedFields.includes("farm_holding")) {
        const farmHolding =
            farmData.farm_holding === null || farmData.farm_holding === ""
                ? null
                : Number(farmData.farm_holding);

        if (
            farmHolding !== null &&
            (!Number.isFinite(farmHolding) || farmHolding < 0)
        ) {
            throwError(
                "Farm holding must be a valid non-negative number."
            );
        }

        values.push(farmHolding);
        updates.push(`farm_holding = $${values.length}`);
    }

    // 5. Validate and prepare farm holding unit
    if (suppliedFields.includes("farm_holding_unit")) {
        const farmHoldingUnit = String(
            farmData.farm_holding_unit ?? ""
        ).trim();

        if (!["Acre", "Guntha"].includes(farmHoldingUnit)) {
            throwError("Farm holding unit must be Acre or Guntha.");
        }

        values.push(farmHoldingUnit);
        updates.push(`farm_holding_unit = $${values.length}`);
    }

    // 6. Update audit fields
    values.push(userIdNumber);
    updates.push(`updated_by = $${values.length}`);

    updates.push("updated_at = CURRENT_TIMESTAMP");

    // 7. Update only the authenticated user's active farm
    values.push(farmIdNumber);
    const farmIdPosition = values.length;

    values.push(userIdNumber);
    const userIdPosition = values.length;

    const query = `
        UPDATE public.farm
        SET ${updates.join(", ")}
        WHERE id = $${farmIdPosition}
          AND user_id = $${userIdPosition}
          AND farm_status = 1
        RETURNING
            id,
            user_id,
            farm_name,
            farm_holding,
            farm_holding_unit,
            farm_status,
            created_by,
            updated_by,
            created_at,
            updated_at
    `;

    const result = await pool.query(query, values);

    if (result.rows.length === 0) {
        throwError(
            "Farm not found, inactive, or does not belong to this user.",
            404
        );
    }

    return result.rows[0];
};

export const getFarmList = async (userId) => {

    const query = `
        SELECT
            f.id AS farm_id,
            f.user_id,
            f.farm_name,
            f.farm_holding,
            f.farm_holding_unit,
            f.farm_status,
            f.created_at,
            f.updated_at

        FROM public.farm f

        WHERE f.user_id = $1
          AND f.farm_status = 1

        ORDER BY f.id DESC
    `;

    const result = await pool.query(query, [userId]);

    return result.rows;
};

export const deleteFarm = async (userId, farmId) => {
    const userIdNumber = Number(userId);
    const farmIdNumber = Number(farmId);

    const throwError = (message, statusCode = 400) => {
        const error = new Error(message);
        error.statusCode = statusCode;
        throw error;
    };

    if (!Number.isInteger(userIdNumber) || userIdNumber <= 0) {
        throwError("Unauthorized user.", 401);
    }

    if (!Number.isInteger(farmIdNumber) || farmIdNumber <= 0) {
        throwError("Valid farmId is required.");
    }

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        // Verify that the active farm belongs to this user.
        const farmResult = await client.query(
            `SELECT id, farm_name
             FROM public.farm
             WHERE id = $1
               AND user_id = $2
               AND farm_status = 1
             FOR UPDATE`,
            [farmIdNumber, userIdNumber]
        );

        if (farmResult.rows.length === 0) {
            throwError(
                "Farm not found, already deleted, or does not belong to this user.",
                404
            );
        }

        // Soft-delete the farm.
        await client.query(
            `UPDATE public.farm
             SET farm_status = 0,
                 updated_by = $1,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $2
               AND user_id = $1`,
            [userIdNumber, farmIdNumber]
        );

        // Deactivate all farming details associated with this farm.
        const farmingDetailsResult = await client.query(
            `UPDATE public.user_farming_details
             SET farming_status = 2,
                 updated_at = CURRENT_TIMESTAMP
             WHERE farm_id = $1
               AND user_id = $2
               AND farming_status = 1
             RETURNING id`,
            [farmIdNumber, userIdNumber]
        );

        await client.query("COMMIT");

        return {
            farm_id: farmIdNumber,
            farm_name: farmResult.rows[0].farm_name,
            farm_status: 0,
            farming_details_deactivated:
                farmingDetailsResult.rowCount
        };

    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};
