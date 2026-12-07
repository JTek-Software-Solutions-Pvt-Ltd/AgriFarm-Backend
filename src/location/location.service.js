import pool from "../config/db.js";

// Get states by country
export const getStates = async (countryId) => {
    const result = await pool.query(
        `SELECT id, country_id, name, code,lgd_code
         FROM state
         WHERE country_id = $1 AND state_status=1 
         ORDER BY name ASC`,
        [countryId]
    );

    return result.rows;
};

// Get districts by state
export const getDistricts = async (stateId) => {
    const result = await pool.query(
        `SELECT id, state_id, name,lgd_code
         FROM districts
         WHERE state_id = $1 AND districts_status = 1
         ORDER BY name ASC`,
        [stateId]
    );

    return result.rows;
};

// Get villages by district
export const getVillages = async (districtId) => {
    const result = await pool.query(
        `SELECT id, district_id, name
         FROM village
         WHERE district_id = $1
         ORDER BY name ASC`,
        [districtId]
    );

    return result.rows;
};

// Validate selected country, state, district and village
export const validateLocation = async ({
    countryId,
    stateId,
    districtId,
    villageId
}) => {
    const result = await pool.query(
        `SELECT 1
         FROM state s
         INNER JOIN districts d ON d.state_id = s.id
         INNER JOIN village v ON v.district_id = d.id
         WHERE s.country_id = $1
           AND s.id = $2
           AND d.id = $3
           AND v.id = $4
         LIMIT 1`,
        [countryId, stateId, districtId, villageId]
    );

    return result.rowCount > 0;
};