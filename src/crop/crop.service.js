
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
