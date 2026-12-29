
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
    const client = await pool.connect();

    const allowedFields = [
        "crop_variety",
        "cultivation_start_date",
        "expected_harvest_date",
        "farming_type",
        "irrigation_method",
        "soil_type",
        "sowing_method",
        "water_source",
        "farm_holding",
        "farm_holding_decimal",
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

    try {
        await client.query("BEGIN");

        // 1. Validate authenticated user
        if (!Number.isInteger(userIdNumber) || userIdNumber <= 0) {
            throwError("Unauthorized user.", 401);
        }

        // 2. Validate farm_id
        if (!Number.isInteger(farmId) || farmId <= 0) {
            throwError("Valid farm_id is required.");
        }

        // 3. Validate crop_id
        if (!Number.isInteger(cropId) || cropId <= 0) {
            throwError("Valid crop_id is required.");
        }

        // 4. Check whether user exists
        const userResult = await client.query(
            `SELECT id
             FROM public.users
             WHERE id = $1
             LIMIT 1`,
            [userIdNumber]
        );

        if (userResult.rows.length === 0) {
            throwError("User not found.", 404);
        }

        // 5. Check farm ownership and active status.
        // Lock the farm row to serialize primary-crop changes.
        const farmResult = await client.query(
            `SELECT id
             FROM public.farm
             WHERE id = $1
               AND user_id = $2
               AND farm_status = 1
             FOR UPDATE`,
            [farmId, userIdNumber]
        );

        if (farmResult.rows.length === 0) {
            throwError(
                "Invalid farm_id. Farm not found or does not belong to this user."
            );
        }

        // 6. Validate crop-wise whole-number holding
        if (
            input.farm_holding !== undefined &&
            input.farm_holding !== null
        ) {
            const farmHolding = Number(input.farm_holding);

            if (!Number.isInteger(farmHolding) || farmHolding < 0) {
                throwError(
                    "farm_holding must be a non-negative integer."
                );
            }
        }

        // 7. Validate crop-wise fractional holding (0-99)
        if (
            input.farm_holding_decimal !== undefined &&
            input.farm_holding_decimal !== null
        ) {
            const farmHoldingDecimal = Number(
                input.farm_holding_decimal
            );

            if (
                !Number.isInteger(farmHoldingDecimal) ||
                farmHoldingDecimal < 0 ||
                farmHoldingDecimal > 99
            ) {
                throwError(
                    "farm_holding_decimal must be an integer between 0 and 99."
                );
            }
        }

        // 8. Validate agriculture_year
        if (
            input.agriculture_year !== undefined &&
            input.agriculture_year !== null
        ) {
            const agricultureYear = String(
                input.agriculture_year
            ).trim();

            if (!/^(\d{4})-(\d{2})$/.test(agricultureYear)) {
                throwError(
                    "Valid agriculture_year is required (e.g. 2026-27)."
                );
            }

            const [startYear, endYear] = agricultureYear
                .split("-")
                .map(Number);

            if (endYear !== (startYear + 1) % 100) {
                throwError(
                    "Invalid agriculture_year. Expected consecutive years."
                );
            }
        }

        // 9. Validate primary_crop
        if (
            input.primary_crop !== undefined &&
            input.primary_crop !== null
        ) {
            const primaryCrop = Number(input.primary_crop);

            if (![0, 1].includes(primaryCrop)) {
                throwError(
                    "primary_crop must be either 0 or 1."
                );
            }
        }

        // 10. Validate crop_category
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

        // 11. Identify fields supplied by the request
        const suppliedFields = allowedFields.filter(
            field =>
                Object.prototype.hasOwnProperty.call(input, field) &&
                input[field] !== undefined
        );

        // 12. Convert supplied values
        const convertedValues = suppliedFields.map(field => {
            const value = input[field];

            if (value === null) {
                return null;
            }

            if (
                field === "primary_crop" ||
                field === "farm_holding" ||
                field === "farm_holding_decimal"
            ) {
                return Number(value);
            }

            if (field === "agriculture_year") {
                return String(value).trim();
            }

            if (field === "season") {
                const season = String(value).trim();
                return season ? season.toLowerCase() : null;
            }

            if (field === "crop_category") {
                return String(value).trim();
            }

            return value;
        });

        // 13. Check whether an ACTIVE farming record already exists
        const existingResult = await client.query(
            `SELECT id
             FROM public.user_farming_details
             WHERE user_id = $1
               AND crop_id = $2
               AND farming_status = 1
             LIMIT 1
             FOR UPDATE`,
            [userIdNumber, cropId]
        );

        let result;

        // 14. If current crop is selected as primary,
        // reset other active crops on the same farm.
        if (Number(input.primary_crop) === 1) {
            await client.query(
                `UPDATE public.user_farming_details
                 SET primary_crop = 0,
                     updated_at = CURRENT_TIMESTAMP
                 WHERE user_id = $1
                   AND farm_id = $2
                   AND farming_status = 1
                   AND primary_crop = 1
                   AND crop_id <> $3`,
                [userIdNumber, farmId, cropId]
            );
        }

        if (existingResult.rows.length > 0) {
            // 15. Update existing ACTIVE record
            const existingId = existingResult.rows[0].id;

            const updateFields = [
                "farm_id = $2",
                ...suppliedFields.map(
                    (field, index) => `${field} = $${index + 3}`
                ),
                "updated_at = CURRENT_TIMESTAMP"
            ];

            const updateValues = [
                existingId,
                farmId,
                ...convertedValues,
                userIdNumber
            ];

            const userIdPlaceholder = updateValues.length;

            const updateQuery = `
                UPDATE public.user_farming_details
                SET ${updateFields.join(", ")}
                WHERE id = $1
                  AND user_id = $${userIdPlaceholder}
                  AND farming_status = 1
                RETURNING *
            `;

            result = await client.query(
                updateQuery,
                updateValues
            );

            if (result.rows.length === 0) {
                throwError(
                    "Active farming details could not be updated. Please try again.",
                    409
                );
            }

        } else {
            // 16. Insert new record without modifying deleted records
            const columns = [
                "user_id",
                "farm_id",
                "crop_id",
                ...suppliedFields,
                "farming_status"
            ];

            const insertValues = [
                userIdNumber,
                farmId,
                cropId,
                ...convertedValues,
                1
            ];

            const placeholders = insertValues.map(
                (_, index) => `$${index + 1}`
            );

            const insertQuery = `
                INSERT INTO public.user_farming_details (
                    ${columns.join(", ")}
                )
                VALUES (${placeholders.join(", ")})
                RETURNING *
            `;

            result = await client.query(
                insertQuery,
                insertValues
            );
        }

        // 17. Commit transaction
        await client.query("COMMIT");

        return result.rows[0];

    } catch (error) {
        await client.query("ROLLBACK");
        throw error;

    } finally {
        client.release();
    }
};

export const updateUserFarmingDetails = async (
    userId,
    farmingDetailsId,
    input = {}
) => {
    const client = await pool.connect();

    const allowedFields = [
        "crop_variety",
        "cultivation_start_date",
        "expected_harvest_date",
        "farming_type",
        "irrigation_method",
        "soil_type",
        "sowing_method",
        "water_source",
        "farm_holding",
        "farm_holding_decimal",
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

    try {
        await client.query("BEGIN");

        // 1. Validate authenticated user
        if (!Number.isInteger(userIdNumber) || userIdNumber <= 0) {
            throwError("Unauthorized user.", 401);
        }

        // 2. Validate farming details ID
        if (!Number.isInteger(detailsIdNumber) || detailsIdNumber <= 0) {
            throwError("Valid farmingDetailsId is required.");
        }

        // 3. Identify supplied fields
        const suppliedFields = allowedFields.filter(
            field =>
                Object.prototype.hasOwnProperty.call(input, field) &&
                input[field] !== undefined
        );

        if (suppliedFields.length === 0) {
            throwError("At least one valid field is required to update.");
        }

        // 4. Verify farming details ownership and lock farm
        const existingResult = await client.query(
            `SELECT
                ufd.id,
                ufd.user_id,
                ufd.farm_id,
                ufd.crop_id
             FROM public.user_farming_details ufd
             INNER JOIN public.farm f
                 ON f.id = ufd.farm_id
                AND f.user_id = ufd.user_id
                AND f.farm_status = 1
             WHERE ufd.id = $1
               AND ufd.user_id = $2
               AND ufd.farming_status = 1
             LIMIT 1
             FOR UPDATE OF f`,
            [detailsIdNumber, userIdNumber]
        );

        if (existingResult.rows.length === 0) {
            throwError(
                "Farming details not found or farm is inactive.",
                404
            );
        }

        const existingRecord = existingResult.rows[0];
        const farmId = existingRecord.farm_id;
        const cropId = existingRecord.crop_id;

        // 5. Validate whole-number crop holding
        if (
            input.farm_holding !== undefined &&
            input.farm_holding !== null
        ) {
            const holding = Number(input.farm_holding);

            if (!Number.isInteger(holding) || holding < 0) {
                throwError(
                    "farm_holding must be a non-negative integer."
                );
            }
        }

        // 6. Validate fractional crop holding (integer 0-99)
        if (
            input.farm_holding_decimal !== undefined &&
            input.farm_holding_decimal !== null
        ) {
            const holdingDecimal = Number(input.farm_holding_decimal);

            if (
                !Number.isInteger(holdingDecimal) ||
                holdingDecimal < 0 ||
                holdingDecimal > 99
            ) {
                throwError(
                    "farm_holding_decimal must be an integer between 0 and 99."
                );
            }
        }

        // 7. Validate agriculture year (YYYY-YY)
        if (
            input.agriculture_year !== undefined &&
            input.agriculture_year !== null
        ) {
            const agricultureYear = String(
                input.agriculture_year
            ).trim();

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

        // 8. Validate primary crop
        if (
            input.primary_crop !== undefined &&
            input.primary_crop !== null
        ) {
            const primaryCrop = Number(input.primary_crop);

            if (![0, 1].includes(primaryCrop)) {
                throwError("primary_crop must be 0 or 1.");
            }
        }

        // 9. Validate crop category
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

        // 10. Reset other active primary crops on the same farm
        if (Number(input.primary_crop) === 1) {
            await client.query(
                `UPDATE public.user_farming_details
                 SET primary_crop = 0,
                     updated_at = CURRENT_TIMESTAMP
                 WHERE user_id = $1
                   AND farm_id = $2
                   AND farming_status = 1
                   AND primary_crop = 1
                   AND id <> $3`,
                [
                    userIdNumber,
                    farmId,
                    detailsIdNumber
                ]
            );
        }

        // 11. Build dynamic UPDATE query
        const values = [];
        const setClauses = [];

        suppliedFields.forEach(field => {
            let value = input[field];

            if (
                [
                    "primary_crop",
                    "farm_holding",
                    "farm_holding_decimal"
                ].includes(field) &&
                value !== null
            ) {
                value = Number(value);
            }

            if (field === "agriculture_year" && value !== null) {
                value = String(value).trim();
            }

            if (field === "season" && value !== null) {
                value = String(value).trim().toLowerCase();
                value = value || null;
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

        // 12. Execute UPDATE
        const query = `
            UPDATE public.user_farming_details
            SET
                ${setClauses.join(", ")},
                updated_at = CURRENT_TIMESTAMP
            WHERE id = ${detailsIdParam}
              AND user_id = ${userIdParam}
              AND farming_status = 1
            RETURNING *
        `;

        const result = await client.query(query, values);

        if (result.rows.length === 0) {
            throwError("Unable to update farming details.", 404);
        }

        // 13. Commit transaction
        await client.query("COMMIT");

        return result.rows[0];

    } catch (error) {
        await client.query("ROLLBACK");
        throw error;

    } finally {
        client.release();
    }
};

export const getUserFarmingDetails = async (userId) => {

    const userIdNumber = Number(userId);

    if (!Number.isInteger(userIdNumber) || userIdNumber <= 0) {
        const error = new Error("Unauthorized user.");
        error.statusCode = 401;
        throw error;
    }

    const query = `
        SELECT
            ufd.id AS farming_details_id,
            ufd.user_id,

            ufd.farm_id,
            f.farm_name,

            -- Total farm holding from farm table
            f.farm_holding AS total_farm_holding,
            f.farm_holding_decimal AS total_farm_holding_decimal,
            f.farm_holding_unit,

            ufd.crop_id,
            c.name AS crop_name,

            -- Location details from farm table
            f.state_id,
            s.name AS state,

            f.district_id,
            d.name AS district,

            f.village_id,
            v.name AS village,

            f.pincode,

            -- Crop-wise holding from user_farming_details
            ufd.farm_holding AS crop_farm_holding,
            ufd.farm_holding_decimal AS crop_farm_holding_decimal,

            ufd.crop_variety,
            ufd.cultivation_start_date,
            ufd.expected_harvest_date,
            ufd.farming_type,
            ufd.irrigation_method,
            ufd.soil_type,
            ufd.sowing_method,
            ufd.water_source,

            ufd.agriculture_year,
            ufd.season,
            ufd.primary_crop,
            ufd.crop_category

        FROM public.user_farming_details ufd

        INNER JOIN public.farm f
            ON f.id = ufd.farm_id
           AND f.user_id = ufd.user_id
           AND f.farm_status = 1

        LEFT JOIN public.crop c
            ON c.id = ufd.crop_id

        LEFT JOIN public.state s
            ON s.id = f.state_id

        LEFT JOIN public.districts d
            ON d.id = f.district_id

        LEFT JOIN public.village v
            ON v.id = f.village_id

        WHERE ufd.user_id = $1
          AND ufd.farming_status = 1

        ORDER BY ufd.id ASC
    `;

    const result = await pool.query(query, [userIdNumber]);

    return {
        farming_details: result.rows.map(row => ({

            farming_details_id: row.farming_details_id,

            farm_id: row.farm_id,
            farm_name: row.farm_name,

            // Total farm holding
            total_farm_holding: row.total_farm_holding,
            total_farm_holding_decimal: row.total_farm_holding_decimal,
            farm_holding_unit: row.farm_holding_unit,

            crop_id: row.crop_id,
            crop_name: row.crop_name,

            // Farm location
            state_id: row.state_id,
            state: row.state,

            district_id: row.district_id,
            district: row.district,

            village_id: row.village_id,
            village: row.village,

            pincode: row.pincode,

            // Crop-wise allocated holding
            farm_holding: row.crop_farm_holding,
            farm_holding_decimal: row.crop_farm_holding_decimal,

            crop_variety: row.crop_variety,
            cultivation_start_date: row.cultivation_start_date,
            expected_harvest_date: row.expected_harvest_date,
            farming_type: row.farming_type,
            irrigation_method: row.irrigation_method,
            soil_type: row.soil_type,
            sowing_method: row.sowing_method,
            water_source: row.water_source,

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

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        // 1. Soft-delete the user's farming details.
        const farmingResult = await client.query(
            `UPDATE public.user_farming_details
             SET
                farming_status = 2,
                primary_crop = 0,
                updated_at = CURRENT_TIMESTAMP
             WHERE id = $1
               AND user_id = $2
               AND farming_status = 1
             RETURNING
                id,
                user_id,
                farm_id,
                crop_id,
                primary_crop,
                farming_status,
                updated_at`,
            [detailsIdNumber, userIdNumber]
        );

        if (farmingResult.rows.length === 0) {
            throwError(
                "Farming details not found or already deleted.",
                404
            );
        }

        const farmingDetails = farmingResult.rows[0];

        let nextPrimaryCrop = null;

        // 2. If deleted crop was primary, assign next active crop.
        if (Number(farmingDetails.primary_crop) === 1) {

            // Reset primary_crop for other active crops on this farm.
            await client.query(
                `UPDATE public.user_farming_details
                 SET
                    primary_crop = 0,
                    updated_at = CURRENT_TIMESTAMP
                 WHERE user_id = $1
                   AND farm_id = $2
                   AND farming_status = 1`,
                [
                    userIdNumber,
                    farmingDetails.farm_id
                ]
            );

            // Find the next active crop on the same farm.
            const nextCropResult = await client.query(
                `SELECT id, crop_id
                 FROM public.user_farming_details
                 WHERE user_id = $1
                   AND farm_id = $2
                   AND farming_status = 1
                 ORDER BY id ASC
                 LIMIT 1
                 FOR UPDATE`,
                [
                    userIdNumber,
                    farmingDetails.farm_id
                ]
            );

            // Assign primary status to the next crop.
            if (nextCropResult.rows.length > 0) {

                const nextCrop = nextCropResult.rows[0];

                await client.query(
                    `UPDATE public.user_farming_details
                     SET
                        primary_crop = 1,
                        updated_at = CURRENT_TIMESTAMP
                     WHERE id = $1
                       AND user_id = $2
                       AND farming_status = 1`,
                    [
                        nextCrop.id,
                        userIdNumber
                    ]
                );

                nextPrimaryCrop = {
                    farming_details_id: nextCrop.id,
                    crop_id: nextCrop.crop_id,
                    primary_crop: 1
                };
            }
        }

        // 3. Soft-delete related calendar tasks.
        const calendarTasksResult = await client.query(
            `UPDATE public.calendar_task
             SET
                task_status = 2,
                updated_at = CURRENT_TIMESTAMP
             WHERE user_id = $1
               AND farm_id = $2
               AND crop_id = $3
               AND task_status <> 2
             RETURNING id`,
            [
                userIdNumber,
                farmingDetails.farm_id,
                farmingDetails.crop_id
            ]
        );

        await client.query("COMMIT");

        return {
            ...farmingDetails,
            calendar_tasks_deactivated: calendarTasksResult.rowCount,
            next_primary_crop: nextPrimaryCrop
        };

    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

export const addFarm = async (userId, farmData = {}) => {
    const farmName = String(farmData.farm_name ?? "").trim();

    const farmHolding =
        farmData.farm_holding === undefined ||
        farmData.farm_holding === null ||
        farmData.farm_holding === ""
            ? null
            : Number(farmData.farm_holding);

    const farmHoldingDecimal =
        farmData.farm_holding_decimal === undefined ||
        farmData.farm_holding_decimal === null ||
        farmData.farm_holding_decimal === ""
            ? 0
            : Number(farmData.farm_holding_decimal);

    const farmHoldingUnit = String(
        farmData.farm_holding_unit ?? "Acre"
    ).trim();

    const stateId = Number(farmData.state_id);
    const districtId = Number(farmData.district_id);
    const villageId = Number(farmData.village_id);

    const pincode = String(farmData.pincode ?? "").trim();

    const throwError = (message, statusCode = 400) => {
        const error = new Error(message);
        error.statusCode = statusCode;
        throw error;
    };

    // 1. Validate farm name
    if (!farmName) {
        throwError("Farm name is required.");
    }

    if (farmName.length > 150) {
        throwError("Farm name cannot exceed 150 characters.");
    }

    // 2. Validate whole-number farm holding
    if (
        farmHolding !== null &&
        (!Number.isInteger(farmHolding) || farmHolding < 0)
    ) {
        throwError(
            "Farm holding must be a non-negative integer."
        );
    }

    // 3. Validate fractional farm holding (integer 0-99)
    if (
        !Number.isInteger(farmHoldingDecimal) ||
        farmHoldingDecimal < 0 ||
        farmHoldingDecimal > 99
    ) {
        throwError(
            "Farm holding decimal must be an integer between 0 and 99."
        );
    }

    if (farmHolding === null && farmHoldingDecimal !== 0) {
        throwError(
            "Farm holding is required when a fractional portion is provided."
        );
    }

    // 4. Validate measurement unit
    if (!["Acre", "Guntha"].includes(farmHoldingUnit)) {
        throwError("Farm holding unit must be Acre or Guntha.");
    }

    // 5. Validate location IDs
    if (
        !Number.isInteger(stateId) ||
        !Number.isInteger(districtId) ||
        !Number.isInteger(villageId) ||
        stateId <= 0 ||
        districtId <= 0 ||
        villageId <= 0
    ) {
        throwError(
            "Valid state_id, district_id and village_id are required."
        );
    }

    // 6. Validate pincode
    if (!/^[1-9][0-9]{5}$/.test(pincode)) {
        throwError("A valid 6-digit Indian pincode is required.");
    }

    // 7. Validate user
    const userResult = await pool.query(
        `SELECT id
         FROM public.users
         WHERE id = $1
         LIMIT 1`,
        [userId]
    );

    if (userResult.rows.length === 0) {
        throwError("User not found.", 404);
    }

    // 8. Validate active state
    const stateResult = await pool.query(
        `SELECT id
         FROM public.state
         WHERE id = $1
           AND state_status = 1
         LIMIT 1`,
        [stateId]
    );

    if (stateResult.rows.length === 0) {
        throwError("Invalid or inactive state.");
    }

    // 9. Validate district belongs to selected state
    const districtResult = await pool.query(
        `SELECT id
         FROM public.districts
         WHERE id = $1
           AND state_id = $2
           AND districts_status = 1
         LIMIT 1`,
        [districtId, stateId]
    );

    if (districtResult.rows.length === 0) {
        throwError(
            "Invalid or inactive district for the selected state."
        );
    }

    // 10. Validate village belongs to selected district
    const villageResult = await pool.query(
        `SELECT id
         FROM public.village
         WHERE id = $1
           AND district_id = $2
           AND village_status = 1
         LIMIT 1`,
        [villageId, districtId]
    );

    if (villageResult.rows.length === 0) {
        throwError(
            "Invalid or inactive village for the selected district."
        );
    }

    // 11. Insert farm with holding, location and pincode
    const result = await pool.query(
        `INSERT INTO public.farm (
            user_id,
            farm_name,
            farm_holding,
            farm_holding_decimal,
            farm_holding_unit,
            state_id,
            district_id,
            village_id,
            pincode,
            farm_status,
            created_by,
            updated_by,
            created_at,
            updated_at
        )
        VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8, $9,
            1, $1, $1,
            CURRENT_TIMESTAMP,
            CURRENT_TIMESTAMP
        )
        RETURNING
            id,
            user_id,
            farm_name,
            farm_holding,
            farm_holding_decimal,
            farm_holding_unit,
            state_id,
            district_id,
            village_id,
            pincode,
            farm_status,
            created_by,
            updated_by,
            created_at,
            updated_at`,
        [
            userId,
            farmName,
            farmHolding,
            farmHoldingDecimal,
            farmHoldingUnit,
            stateId,
            districtId,
            villageId,
            pincode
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

    // 2. Allowed update fields
    const allowedFields = [
        "farm_name",
        "farm_holding",
        "farm_holding_decimal",
        "farm_holding_unit",
        "state_id",
        "district_id",
        "village_id",
        "pincode"
    ];

    const suppliedFields = allowedFields.filter(
        field =>
            Object.prototype.hasOwnProperty.call(farmData, field) &&
            farmData[field] !== undefined
    );

    if (suppliedFields.length === 0) {
        throwError("At least one field is required to update the farm.");
    }

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        // 3. Fetch and lock the authenticated user's active farm
        const farmResult = await client.query(
            `SELECT
                id,
                state_id,
                district_id,
                village_id
             FROM public.farm
             WHERE id = $1
               AND user_id = $2
               AND farm_status = 1
             FOR UPDATE`,
            [farmIdNumber, userIdNumber]
        );

        if (farmResult.rows.length === 0) {
            throwError(
                "Farm not found, inactive, or does not belong to this user.",
                404
            );
        }

        const existingFarm = farmResult.rows[0];

        const updates = [];
        const values = [];

        // 4. Validate and prepare farm name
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

        // 5. Validate and prepare whole-number farm holding
        if (suppliedFields.includes("farm_holding")) {
            const farmHolding =
                farmData.farm_holding === null ||
                farmData.farm_holding === ""
                    ? null
                    : Number(farmData.farm_holding);

            if (
                farmHolding !== null &&
                (!Number.isInteger(farmHolding) || farmHolding < 0)
            ) {
                throwError(
                    "Farm holding must be a non-negative integer."
                );
            }

            values.push(farmHolding);
            updates.push(`farm_holding = $${values.length}`);
        }

        // 6. Validate and prepare fractional farm holding
        if (suppliedFields.includes("farm_holding_decimal")) {
            const farmHoldingDecimal =
                farmData.farm_holding_decimal === null ||
                farmData.farm_holding_decimal === ""
                    ? null
                    : Number(farmData.farm_holding_decimal);

            if (
                farmHoldingDecimal !== null &&
                (
                    !Number.isInteger(farmHoldingDecimal) ||
                    farmHoldingDecimal < 0 ||
                    farmHoldingDecimal > 99
                )
            ) {
                throwError(
                    "Farm holding decimal must be an integer between 0 and 99."
                );
            }

            values.push(farmHoldingDecimal);
            updates.push(`farm_holding_decimal = $${values.length}`);
        }

        // 7. Validate and prepare farm holding unit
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

        // 8. Validate and prepare pincode
        if (suppliedFields.includes("pincode")) {
            const pincode = String(farmData.pincode ?? "").trim();

            if (!/^[1-9][0-9]{5}$/.test(pincode)) {
                throwError("A valid 6-digit Indian pincode is required.");
            }

            values.push(pincode);
            updates.push(`pincode = $${values.length}`);
        }

        // 9. Resolve final location IDs
        const locationFields = [
            "state_id",
            "district_id",
            "village_id"
        ];

        const locationChanged = locationFields.some(
            field => suppliedFields.includes(field)
        );

        if (locationChanged) {
            const stateId = suppliedFields.includes("state_id")
                ? Number(farmData.state_id)
                : existingFarm.state_id;

            const districtId = suppliedFields.includes("district_id")
                ? Number(farmData.district_id)
                : existingFarm.district_id;

            const villageId = suppliedFields.includes("village_id")
                ? Number(farmData.village_id)
                : existingFarm.village_id;

            if (
                !Number.isInteger(stateId) || stateId <= 0 ||
                !Number.isInteger(districtId) || districtId <= 0 ||
                !Number.isInteger(villageId) || villageId <= 0
            ) {
                throwError(
                    "Valid state_id, district_id and village_id are required for location updates."
                );
            }

            // 10. Validate active state
            const stateResult = await client.query(
                `SELECT id
                 FROM public.state
                 WHERE id = $1
                   AND state_status = 1
                 LIMIT 1`,
                [stateId]
            );

            if (stateResult.rows.length === 0) {
                throwError("Invalid or inactive state.");
            }

            // 11. Validate district belongs to selected state
            const districtResult = await client.query(
                `SELECT id
                 FROM public.districts
                 WHERE id = $1
                   AND state_id = $2
                   AND districts_status = 1
                 LIMIT 1`,
                [districtId, stateId]
            );

            if (districtResult.rows.length === 0) {
                throwError(
                    "Invalid or inactive district for the selected state."
                );
            }

            // 12. Validate village belongs to selected district
            const villageResult = await client.query(
                `SELECT id
                 FROM public.village
                 WHERE id = $1
                   AND district_id = $2
                   AND village_status = 1
                 LIMIT 1`,
                [villageId, districtId]
            );

            if (villageResult.rows.length === 0) {
                throwError(
                    "Invalid or inactive village for the selected district."
                );
            }

            values.push(stateId);
            updates.push(`state_id = $${values.length}`);

            values.push(districtId);
            updates.push(`district_id = $${values.length}`);

            values.push(villageId);
            updates.push(`village_id = $${values.length}`);
        }

        // 13. Update audit fields
        values.push(userIdNumber);
        updates.push(`updated_by = $${values.length}`);

        updates.push("updated_at = CURRENT_TIMESTAMP");

        // 14. Update farm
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
                farm_holding_decimal,
                farm_holding_unit,
                state_id,
                district_id,
                village_id,
                pincode,
                farm_status,
                created_by,
                updated_by,
                created_at,
                updated_at
        `;

        const result = await client.query(query, values);

        if (result.rows.length === 0) {
            throwError("Unable to update farm.", 404);
        }

        await client.query("COMMIT");

        return result.rows[0];

    } catch (error) {
        await client.query("ROLLBACK");
        throw error;

    } finally {
        client.release();
    }
};

export const getFarmList = async (userId) => {

    const query = `
        SELECT
            f.id AS farm_id,
            f.user_id,
            f.farm_name,

            f.farm_holding,
            f.farm_holding_decimal,
            f.farm_holding_unit,

            f.state_id,
            s.name AS state,

            f.district_id,
            d.name AS district,

            f.village_id,
            v.name AS village,

            f.pincode,

            f.farm_status,
            f.created_at,
            f.updated_at

        FROM public.farm f

        LEFT JOIN public.state s
            ON s.id = f.state_id

        LEFT JOIN public.districts d
            ON d.id = f.district_id

        LEFT JOIN public.village v
            ON v.id = f.village_id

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

        // Soft-delete all calendar tasks associated with this farm.
        const calendarTasksResult = await client.query(
            `UPDATE public.calendar_task
             SET task_status = 2,
                 updated_at = CURRENT_TIMESTAMP
             WHERE farm_id = $1
               AND user_id = $2
               AND task_status <> 2
             RETURNING id`,
            [farmIdNumber, userIdNumber]
        );

        await client.query("COMMIT");

        return {
            farm_id: farmIdNumber,
            farm_name: farmResult.rows[0].farm_name,
            farm_status: 0,
            farming_details_deactivated: farmingDetailsResult.rowCount,
            calendar_tasks_deactivated: calendarTasksResult.rowCount
        };

    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};
