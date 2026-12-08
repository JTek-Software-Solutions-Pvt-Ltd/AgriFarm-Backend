
import pool from "../config/db.js";


const getLatestMandiPrices = async ({
    cropId,
    latitude = null,
    longitude = null,
    districtId = null,
    stateId = null,
    limit = 1000000
}) => {

    const query = `
            WITH latest_dates AS (
                SELECT
                    cp.crop_id,
                    cp.mandi_id,
                    MAX(cp.market_date) AS market_date
                FROM crop_price cp
                WHERE cp.crop_id = $1
                GROUP BY cp.crop_id, cp.mandi_id
            ),

            price_summary AS (
                SELECT
                    cp.crop_id,
                    cp.mandi_id,
                    MIN(cp.min_price) AS min_price,
                    MAX(cp.max_price) AS max_price,
                    ROUND(AVG(cp.modal_price), 2) AS modal_price,
                    MAX(cp.market_date) AS market_date,
                    MAX(cp.price_unit) AS price_unit
                FROM crop_price cp
                INNER JOIN latest_dates ld
                    ON ld.crop_id = cp.crop_id
                AND ld.mandi_id = cp.mandi_id
                AND ld.market_date = cp.market_date
                GROUP BY cp.crop_id, cp.mandi_id
            ),

            mandi_results AS (
                SELECT
                    c.id AS crop_id,
                    c.name AS crop_name,

                    m.id AS mandi_id,
                    m.name AS mandi_name,

                    d.id AS district_id,
                    d.name AS district_name,

                    s.id AS state_id,
                    s.name AS state_name,

                    ps.min_price,
                    ps.max_price,
                    ps.modal_price,
                    TO_CHAR(ps.market_date, 'DD-MM-YYYY') AS market_date,
                    ps.price_unit,

                    m.latitude,
                    m.longitude,

                    CASE
                        WHEN $4::double precision IS NOT NULL
                        AND $5::double precision IS NOT NULL
                        AND m.latitude IS NOT NULL
                        AND m.longitude IS NOT NULL
                        THEN
                            6371 * 2 * ASIN(
                                SQRT(
                                    LEAST(
                                        1,
                                        POWER(
                                            SIN(
                                                RADIANS(
                                                    m.latitude::double precision - $4
                                                ) / 2
                                            ),
                                            2
                                        )
                                        +
                                        COS(RADIANS($4))
                                        * COS(RADIANS(m.latitude::double precision))
                                        * POWER(
                                            SIN(
                                                RADIANS(
                                                    m.longitude::double precision - $5
                                                ) / 2
                                            ),
                                            2
                                        )
                                    )
                                )
                            )
                        ELSE NULL
                    END AS distance_km

                FROM price_summary ps

                INNER JOIN crop c
                    ON c.id = ps.crop_id

                INNER JOIN mandi m
                    ON m.id = ps.mandi_id

                INNER JOIN districts d
                    ON d.id = m.district_id

                INNER JOIN state s
                    ON s.id = d.state_id

                WHERE
                    ($2::integer IS NULL OR d.id = $2)
                    AND ($3::integer IS NULL OR s.id = $3)
                    AND (
                        ($4::double precision IS NULL
                        AND $5::double precision IS NULL)
                        OR (
                            m.latitude IS NOT NULL
                            AND m.longitude IS NOT NULL
                        )
                    )
            )

            SELECT *
            FROM mandi_results
            ORDER BY
                distance_km ASC NULLS LAST,
                market_date DESC,
                mandi_name ASC
            LIMIT $6
        `;

        const result = await pool.query(query, [
            cropId,
            districtId,
            stateId,
            latitude,
            longitude,
            limit
        ]);

        return result.rows;

        
    };



export const getNearestMandisByCrop = async ({
    userId,
    cropId,
    stateId = null,
    districtId = null
}) => {

    // 1. Validate user and get saved location

    const userResult = await pool.query(
        `SELECT
            id,
            latitude,
            longitude,
            state_id,
            district_id
         FROM users
         WHERE id = $1`,
        [userId]
    );

    if (!userResult.rows.length) {
        const error = new Error("User not found.");
        error.statusCode = 404;
        throw error;
    }

    const user = userResult.rows[0];

    // Explicit stateId/districtId override user's saved location.
    const effectiveStateId = stateId ?? user.state_id;
    const effectiveDistrictId = districtId ?? user.district_id;

    const latitude = user.latitude == null
        ? null
        : Number(user.latitude);

    const longitude = user.longitude == null
        ? null
        : Number(user.longitude);

    const hasCoordinates =
        Number.isFinite(latitude) &&
        Number.isFinite(longitude);

    // 2. If coordinates exist, find nearest 10 mandis.
    // Explicit state/district filters are applied only when supplied.

    // 2. If coordinates exist, find nearest 10 mandis.
    // Apply selected district/state filters when supplied.

    if (hasCoordinates) {

        const rows = await getLatestMandiPrices({
            cropId,
            latitude,
            longitude,
            districtId: districtId ?? null,
            stateId: stateId ?? null,
            limit: 10
        });

        if (rows.length) {
            return {
                searchType: districtId
                    ? "district_nearest"
                    : stateId
                        ? "state_nearest"
                        : "nearest",
                message: districtId
                    ? "Nearest mandis in the selected district retrieved successfully."
                    : "Nearest mandis retrieved successfully.",
                total: rows.length,
                data: rows
            };
        }
    }

    // 3. If coordinates are unavailable, try district first.

    if (effectiveDistrictId) {

        const districtRows = await getLatestMandiPrices({
            cropId,
            districtId: effectiveDistrictId,
            stateId: effectiveStateId,
            limit: 10
        });

        if (districtRows.length) {
            return {
                searchType: "district",
                message: "District-wise mandi prices retrieved successfully.",
                total: districtRows.length,
                data: districtRows
            };
        }
    }

    // 4. If district has no prices, get state-wise results.

    if (effectiveStateId) {

        const stateRows = await getLatestMandiPrices({
            cropId,
            stateId: effectiveStateId,
            limit: 10
        });

        if (stateRows.length) {
            return {
                searchType: "state",
                message: "State-wise mandi prices retrieved successfully.",
                total: stateRows.length,
                data: stateRows
            };
        }
    }

    const error = new Error(
        "No mandi prices found for this crop in the available location."
    );

    error.statusCode = 200;
    throw error;
};


export const compareCropPrices = async ({
    cropId,
    days = 2,
    stateId = null,
    districtId = null
}) => {

    const query = `
        WITH price_data AS (
            SELECT
                cp.crop_id,
                c.name AS crop_name,
                cp.mandi_id,
                m.name AS mandi_name,

                d.id AS district_id,
                d.name AS district_name,

                s.id AS state_id,
                s.name AS state_name,

                cp.market_date,
                cp.variety,
                cp.grade,
                cp.min_price,
                cp.max_price,
                cp.modal_price,
                cp.arrival_quantity,
                cp.price_unit,
                cp.source_name,

                LAG(cp.modal_price) OVER (
                    PARTITION BY
                        cp.mandi_id,
                        cp.variety,
                        cp.grade,
                        cp.source_name
                    ORDER BY cp.market_date
                ) AS previous_modal_price,

                LAG(cp.market_date) OVER (
                    PARTITION BY
                        cp.mandi_id,
                        cp.variety,
                        cp.grade,
                        cp.source_name
                    ORDER BY cp.market_date
                ) AS previous_market_date

            FROM crop_price cp

            JOIN crop c
                ON c.id = cp.crop_id

            JOIN mandi m
                ON m.id = cp.mandi_id

            JOIN districts d
                ON d.id = m.district_id

            JOIN state s
                ON s.id = d.state_id

            WHERE
                cp.crop_id = $1

                AND cp.market_date >=
                    CURRENT_DATE - ($2::integer - 1)

                AND cp.market_date <= CURRENT_DATE

                AND ($3::integer IS NULL OR s.id = $3)

                AND ($4::integer IS NULL OR d.id = $4)
        )

        SELECT
            *,
            ROUND(
                (modal_price - previous_modal_price)::numeric,
                2
            ) AS price_difference,

            CASE
                WHEN previous_modal_price IS NOT NULL
                     AND previous_modal_price <> 0
                THEN ROUND(
                    (
                        (modal_price - previous_modal_price)
                        / previous_modal_price
                    ) * 100,
                    2
                )
                ELSE NULL
            END AS price_change_percentage,

            CASE
                WHEN previous_modal_price IS NULL THEN 'NO_PREVIOUS_DATA'
                WHEN modal_price > previous_modal_price THEN 'INCREASED'
                WHEN modal_price < previous_modal_price THEN 'DECREASED'
                ELSE 'UNCHANGED'
            END AS price_trend

        FROM price_data

        ORDER BY
            mandi_name,
            variety,
            grade,
            market_date DESC;
    `;

    const result = await pool.query(query, [
        cropId,
        days,
        stateId,
        districtId
    ]);

    const mandiMap = new Map();

for (const row of result.rows) {
    if (!mandiMap.has(row.mandi_id)) {
        mandiMap.set(row.mandi_id, {
            mandi_id: row.mandi_id,
            mandi_name: row.mandi_name,

            crop_id: row.crop_id,
            crop_name: row.crop_name,

            district_id: row.district_id,
            district_name: row.district_name,

            state_id: row.state_id,
            state_name: row.state_name,

            price_history: []
        });
    }

    const mandi = mandiMap.get(row.mandi_id);

    mandi.price_history.push({
        market_date: row.market_date,
        variety: row.variety,
        grade: row.grade,

        min_price: Number(row.min_price),
        max_price: Number(row.max_price),
        modal_price: Number(row.modal_price),

        arrival_quantity: row.arrival_quantity,
        price_unit: row.price_unit,
        source_name: row.source_name,

        previous_market_date: row.previous_market_date,

        previous_modal_price:
            row.previous_modal_price === null
                ? null
                : Number(row.previous_modal_price),

        price_difference:
            row.price_difference === null
                ? null
                : Number(row.price_difference),

        price_change_percentage:
            row.price_change_percentage === null
                ? null
                : Number(row.price_change_percentage),

        price_trend: row.price_trend
    });
}

return Array.from(mandiMap.values());
};
