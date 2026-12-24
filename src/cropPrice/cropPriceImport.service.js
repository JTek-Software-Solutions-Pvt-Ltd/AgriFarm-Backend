import path from "node:path";
import XLSX from "xlsx";
import pool from "../config/db.js";
import { getMandiCoordinates } from "./geocoding.service.js";
const geocodingCache = new Map();
const IMPORT_SOURCE = "Other";
const IMPORT_PRICE_UNIT = "Quintal";
const MAX_REPORTED_ERRORS = 250;

const HEADER_ALIASES = {
    state: ["State"],
    district: ["District"],
    market: ["Market"],
    commodity: ["Commodity"],
    variety: ["Variety"],
    grade: ["Grade"],
    marketDate: ["Arrival_Date", "Arrival Date", "Market_Date", "Market Date"],
    minPrice: ["Min_x0020_Price", "Min Price", "Min_Price"],
    maxPrice: ["Max_x0020_Price", "Max Price", "Max_Price"],
    modalPrice: ["Modal_x0020_Price", "Modal Price", "Modal_Price"]
};

// Source spellings seen commonly in government datasets.
// Add aliases here when your state master uses a different official spelling.
const STATE_ALIASES = new Map([
    ["keralam", "Kerala"],
    ["orissa", "Odisha"],
    ["uttaranchal", "Uttarakhand"],
    ["pondicherry", "Puducherry"],
    ["jammu & kashmir", "Jammu and Kashmir"]
]);

const normalize = (value) =>
    String(value ?? "")
        .normalize("NFKC")
        .trim()
        .replace(/\s+/g, " ");

const normalizeKey = (value) => normalize(value).toLocaleLowerCase("en-IN");

function getCell(row, aliases) {
    const keys = Object.keys(row);
    for (const alias of aliases) {
        const found = keys.find((key) => normalizeKey(key) === normalizeKey(alias));
        if (found !== undefined) return row[found];
    }
    return undefined;
}

function parsePrice(value, field, rowNumber) {
    if (value === undefined || value === null || normalize(value) === "") return null;

    const cleaned = String(value).replace(/,/g, "").trim();
    const number = Number(cleaned);

    if (!Number.isFinite(number) || number < 0) {
        throw new Error(`${field} must be a valid non-negative number.`);
    }
    return number;
}



function parseMarketDate(value) {
    if (value === null || value === undefined || value === "") {
        throw new Error("Market date is required.");
    }

    // Excel Date object
    if (value instanceof Date && !Number.isNaN(value.getTime())) {
        const year = value.getFullYear();
        const month = String(value.getMonth() + 1).padStart(2, "0");
        const day = String(value.getDate()).padStart(2, "0");

        return `${year}-${month}-${day}`;
    }

    // Excel serial date
    if (typeof value === "number" && Number.isFinite(value)) {
        const parts = XLSX.SSF.parse_date_code(value);

        if (!parts) {
            throw new Error("Invalid Excel date.");
        }

        return parseMarketDate(
            `${String(parts.d).padStart(2, "0")}-${String(parts.m).padStart(2, "0")}-${parts.y}`
        );
    }

    const input = normalize(value);

    // DD-MM-YYYY or DD/MM/YYYY
    const dmy = input.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);

    if (dmy) {
        const day = Number(dmy[1]);
        const month = Number(dmy[2]);
        const year = Number(dmy[3]);

        const date = new Date(Date.UTC(year, month - 1, day));

        if (
            date.getUTCFullYear() !== year ||
            date.getUTCMonth() !== month - 1 ||
            date.getUTCDate() !== day
        ) {
            throw new Error(`Invalid market date: ${input}`);
        }

        return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    }

    // YYYY-MM-DD
    const iso = input.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);

    if (iso) {
        const [, year, month, day] = iso;
        return parseMarketDate(`${day}-${month}-${year}`);
    }

    throw new Error(
        `Unsupported market date "${input}". Expected DD-MM-YYYY or YYYY-MM-DD.`
    );
}


function parseWorkbook(buffer, originalname) {
    const extension = path.extname(originalname || "").toLowerCase();

    if (![".csv", ".xlsx", ".xls"].includes(extension)) {
        throw new Error("Only CSV, XLSX and XLS files are supported.");
    }

    const workbook = XLSX.read(buffer, {
        type: "buffer",
        cellDates: false,
        raw: false
    });

    const firstSheet = workbook.SheetNames[0];

    if (!firstSheet) {
        throw new Error("The uploaded file has no worksheet.");
    }

    const worksheet = workbook.Sheets[firstSheet];

    const rows = XLSX.utils.sheet_to_json(worksheet, {
        defval: null,
        raw: true
    });

    if (!rows.length) {
        throw new Error("The uploaded file contains no data rows.");
    }

    const requiredHeaders = [
        "state", "district", "market", "commodity", "marketDate",
        "minPrice", "maxPrice", "modalPrice"
    ];

    const headers = Object.keys(rows[0]).map(normalizeKey);

    for (const field of requiredHeaders) {
        const aliases = HEADER_ALIASES[field].map(normalizeKey);

        if (!aliases.some(alias => headers.includes(alias))) {
            throw new Error(
                `Missing required column: ${HEADER_ALIASES[field][0]}`
            );
        }
    }

    // Debug market dates after header validation
    rows.forEach((row, index) => {
        const rawMarketDate = getCell(
            row,
            HEADER_ALIASES.marketDate
        );

        const parsedMarketDate = parseMarketDate(rawMarketDate);

        console.log("Market date debug:", {
            row: index + 1,
            raw: rawMarketDate,
            type: typeof rawMarketDate,
            parsed: parsedMarketDate
        });
    });

    return rows;
}


async function findIndiaCountryId(client) {
    const result = await client.query(`
        SELECT id
        FROM country
        WHERE LOWER(BTRIM(name)) = 'india'
        LIMIT 1
    `);

    if (!result.rows[0]) {
        throw new Error(
            'India was not found in the country table. Please add India first.'
        );
    }

    return result.rows[0].id;
}

async function findOrCreateState(
    client,
    stateName,
    countryId,
    createdBy,
    stateCache
) {
    const inputKey = normalizeKey(stateName);
    const canonicalName = STATE_ALIASES.get(inputKey) || normalize(stateName);
    const cacheKey = normalizeKey(canonicalName);

    if (stateCache.has(cacheKey)) {
        return stateCache.get(cacheKey);
    }

    // Prevent concurrent imports from creating duplicate states.
    await client.query(
        `SELECT pg_advisory_xact_lock(hashtext($1))`,
        [`state:${countryId}:${cacheKey}`]
    );

    const existing = await client.query(
        `SELECT id
         FROM state
         WHERE country_id = $1
           AND LOWER(BTRIM(name)) = LOWER(BTRIM($2))
         LIMIT 1`,
        [countryId, canonicalName]
    );

    if (existing.rows[0]) {
        const stateId = existing.rows[0].id;
        stateCache.set(cacheKey, stateId);
        return stateId;
    }

    const inserted = await client.query(
        `INSERT INTO state (
            country_id,
            name,
            created_by,
            created_at,
            updated_at
        )
        VALUES ($1, $2, $3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        RETURNING id`,
        [countryId, canonicalName, createdBy]
    );

    const stateId = inserted.rows[0].id;

    stateCache.set(cacheKey, stateId);

    return stateId;
}

async function findOrCreateDistrict(
    client,
    stateId,
    districtName,
    createdBy,
    districtCache
) {
    const normalizedName = normalize(districtName);
    const cacheKey = `${stateId}:${normalizeKey(normalizedName)}`;

    if (districtCache.has(cacheKey)) {
        return districtCache.get(cacheKey);
    }

    // Prevent concurrent imports from creating duplicate districts.
    await client.query(
        `SELECT pg_advisory_xact_lock(hashtext($1))`,
        [`district:${stateId}:${normalizeKey(normalizedName)}`]
    );

    const existing = await client.query(
        `SELECT id
         FROM districts
         WHERE state_id = $1
           AND LOWER(BTRIM(name)) = LOWER(BTRIM($2))
         LIMIT 1`,
        [stateId, normalizedName]
    );

    if (existing.rows[0]) {
        const districtId = existing.rows[0].id;
        districtCache.set(cacheKey, districtId);
        return districtId;
    }

    const inserted = await client.query(
        `INSERT INTO districts (
            state_id,
            name,
            created_by,
            created_at,
            updated_at
        )
        VALUES ($1, $2, $3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        RETURNING id`,
        [stateId, normalizedName, createdBy]
    );

    const districtId = inserted.rows[0].id;

    districtCache.set(cacheKey, districtId);

    return districtId;
}

async function findOrCreateCrop(client, commodity, sourceName, createdBy, cropCache) {
    const key = normalizeKey(commodity);
    if (cropCache.has(key)) return cropCache.get(key);

    // A source alias takes precedence over a same-spelled crop master entry.
    const aliasResult = await client.query(
        `SELECT crop_id
         FROM crop_alias
         WHERE LOWER(BTRIM(alias_name)) = LOWER(BTRIM($1))
         LIMIT 1`,
        [normalize(commodity)]
    );

    if (aliasResult.rows[0]) {
        cropCache.set(key, aliasResult.rows[0].crop_id);
        return aliasResult.rows[0].crop_id;
    }

    const existing = await client.query(
        `SELECT id
         FROM crop
         WHERE LOWER(BTRIM(name)) = LOWER(BTRIM($1))
         LIMIT 1`,
        [normalize(commodity)]
    );

    if (existing.rows[0]) {
        cropCache.set(key, existing.rows[0].id);
        return existing.rows[0].id;
    }

    const inserted = await client.query(
        `INSERT INTO crop (name, source_name, created_by, created_at, updated_at)
         VALUES ($1, $2, $3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
         ON CONFLICT DO NOTHING
         RETURNING id`,
        [normalize(commodity), sourceName, createdBy]
    );

    let cropId = inserted.rows[0]?.id;

    // Handles a concurrent import creating the same normalized crop.
    if (!cropId) {
        const reread = await client.query(
            `SELECT id
             FROM crop
             WHERE LOWER(BTRIM(name)) = LOWER(BTRIM($1))
             LIMIT 1`,
            [normalize(commodity)]
        );
        cropId = reread.rows[0]?.id;
    }

    if (!cropId) throw new Error(`Could not create or find crop "${commodity}".`);

    cropCache.set(key, cropId);
    return cropId;
}

async function findOrCreateMandi(client, districtId, marketName, createdBy, mandiCache) {
    const key = `${districtId}:${normalizeKey(marketName)}`;
    if (mandiCache.has(key)) return mandiCache.get(key);

    const existing = await client.query(
        `SELECT id
         FROM mandi
         WHERE district_id = $1
           AND LOWER(BTRIM(name)) = LOWER(BTRIM($2))
         LIMIT 1`,
        [districtId, normalize(marketName)]
    );

    if (existing.rows[0]) {
        mandiCache.set(key, existing.rows[0].id);
        return existing.rows[0].id;
    }

    const inserted = await client.query(
        `INSERT INTO mandi (district_id, name, created_by, created_at, updated_at)
         VALUES ($1, $2, $3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
         ON CONFLICT DO NOTHING
         RETURNING id`,
        [districtId, normalize(marketName), createdBy]
    );

    let mandiId = inserted.rows[0]?.id;

    if (!mandiId) {
        const reread = await client.query(
            `SELECT id
             FROM mandi
             WHERE district_id = $1
               AND LOWER(BTRIM(name)) = LOWER(BTRIM($2))
             LIMIT 1`,
            [districtId, normalize(marketName)]
        );
        mandiId = reread.rows[0]?.id;
    }

    if (!mandiId) throw new Error(`Could not create or find mandi "${marketName}".`);

    mandiCache.set(key, mandiId);
    return mandiId;
}

async function upsertCropPrice(client, record) {
    const result = await client.query(
        `INSERT INTO crop_price (
            crop_id,
            mandi_id,
            category_id,
            market_date,
            variety,
            grade,
            min_price,
            max_price,
            modal_price,
            arrival_quantity,
            price_unit,
            source_name,
            created_by,
            updated_by,
            created_at,
            updated_at
        )
        VALUES (
            $1, $2, NULL, $3, $4, $5, $6, $7, $8, NULL,
            $9, $10, $11, $11, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
        )
        ON CONFLICT (
            crop_id,
            mandi_id,
            market_date,
            (COALESCE(category_id, -1)),
            (LOWER(BTRIM(COALESCE(variety, '')))),
            (LOWER(BTRIM(COALESCE(grade, '')))),
            (LOWER(BTRIM(COALESCE(source_name, ''))))
        )
        DO UPDATE SET
            min_price = EXCLUDED.min_price,
            max_price = EXCLUDED.max_price,
            modal_price = EXCLUDED.modal_price,
            price_unit = EXCLUDED.price_unit,
            updated_by = EXCLUDED.updated_by,
            updated_at = CURRENT_TIMESTAMP
        RETURNING id, (xmax = 0) AS inserted`,
        [
            record.cropId,
            record.mandiId,
            record.marketDate,
            record.variety,
            record.grade,
            record.minPrice,
            record.maxPrice,
            record.modalPrice,
            record.priceUnit,
            record.sourceName,
            record.importedBy
        ]
    );

    return {
        id: result.rows[0].id,
        inserted: result.rows[0].inserted
    };
}

export const importCropPricesFromFile = async ({
    buffer,
    originalname,
    importedBy = null
}) => {
    if (!buffer || !Buffer.isBuffer(buffer)) {
        const error = new Error("Uploaded file is missing.");
        error.statusCode = 400;
        throw error;
    }

    const rows = parseWorkbook(buffer, originalname);
    const client = await pool.connect();

    const summary = {
        totalRecords: rows.length,
        insertedRecords: 0,
        updatedRecords: 0,
        failedRecords: 0,
        skippedRecords: 0,
        errors: []
    };

    const stateCache = new Map();
    const districtCache = new Map();
    const cropCache = new Map();
    const mandiCache = new Map();

    let importLogId;

    try {
        await client.query("BEGIN");

        const countryId = await findIndiaCountryId(client);

        const logResult = await client.query(
            `INSERT INTO crop_price_import_log
                (file_name, source_name, price_unit, total_records,
                 imported_by, status)
             VALUES ($1, $2, $3, $4, $5, 'processing')
             RETURNING id`,
            [
                path.basename(originalname || "upload"),
                IMPORT_SOURCE,
                IMPORT_PRICE_UNIT,
                rows.length,
                importedBy
            ]
        );

        importLogId = logResult.rows[0].id;

        for (let index = 0; index < rows.length; index++) {
            const row = rows[index];
            const rowNumber = index + 2;

            // Start an independent transaction point for this row.
            await client.query("SAVEPOINT crop_price_row");

            try {
                const state = normalize(
                    getCell(row, HEADER_ALIASES.state)
                );

                const district = normalize(
                    getCell(row, HEADER_ALIASES.district)
                );

                const market = normalize(
                    getCell(row, HEADER_ALIASES.market)
                );

                const commodity = normalize(
                    getCell(row, HEADER_ALIASES.commodity)
                );

                const varietyValue = normalize(
                    getCell(row, HEADER_ALIASES.variety)
                );

                const gradeValue = normalize(
                    getCell(row, HEADER_ALIASES.grade)
                );

                if (!state || !district || !market || !commodity) {
                    throw new Error(
                        "State, District, Market and Commodity are required."
                    );
                }

                const marketDate = parseMarketDate(
                    getCell(row, HEADER_ALIASES.marketDate)
                );

                const minPrice = parsePrice(
                    getCell(row, HEADER_ALIASES.minPrice),
                    "Min price",
                    rowNumber
                );

                const maxPrice = parsePrice(
                    getCell(row, HEADER_ALIASES.maxPrice),
                    "Max price",
                    rowNumber
                );

                const modalPrice = parsePrice(
                    getCell(row, HEADER_ALIASES.modalPrice),
                    "Modal price",
                    rowNumber
                );

                if (
                    minPrice !== null &&
                    maxPrice !== null &&
                    minPrice > maxPrice
                ) {
                    throw new Error(
                        "Min price cannot be greater than max price."
                    );
                }

                const stateId = await findOrCreateState(
                    client,
                    state,
                    countryId,
                    importedBy,
                    stateCache
                );

                const districtId = await findOrCreateDistrict(
                    client,
                    stateId,
                    district,
                    importedBy,
                    districtCache
                );

                const cropId = await findOrCreateCrop(
                    client,
                    commodity,
                    IMPORT_SOURCE,
                    importedBy,
                    cropCache
                );

                const mandiId = await findOrCreateMandi(
                    client,
                    districtId,
                    market,
                    importedBy,
                    mandiCache
                );
                try {
                    const geocodingKey = `${state}|${district}|${market}`
                        .toLowerCase()
                        .trim();

                    if (!geocodingCache.has(geocodingKey)) {
                        const coordinates = await updateMandiCoordinates(
                            client,
                            mandiId,
                            market,
                            district,
                            state
                        );

                        geocodingCache.set(geocodingKey, coordinates || null);
                    }
                } catch (geoError) {
                    // Geocoding failure should not stop crop-price import.
                    console.error(
                        `Mandi geocoding failed for ${market}:`,
                        geoError.message
                    );
                }
                const result = await upsertCropPrice(client, {
                    cropId,
                    mandiId,
                    marketDate,
                    variety: varietyValue || null,
                    grade: gradeValue || null,
                    minPrice,
                    maxPrice,
                    modalPrice,
                    priceUnit: IMPORT_PRICE_UNIT,
                    sourceName: IMPORT_SOURCE,
                    importedBy
                });

                if (result.inserted) {
                    summary.insertedRecords++;
                } else {
                    summary.updatedRecords++;
                }

                // Commit this row's work within the main transaction.
                await client.query(
                    "RELEASE SAVEPOINT crop_price_row"
                );

            } catch (rowError) {

                // Roll back only the failed row.
                await client.query(
                    "ROLLBACK TO SAVEPOINT crop_price_row"
                );

                await client.query(
                    "RELEASE SAVEPOINT crop_price_row"
                );

                // Clear caches because a failed row may have created
                // records that were rolled back.
                stateCache.clear();
                districtCache.clear();
                cropCache.clear();
                mandiCache.clear();

                summary.failedRecords++;

                if (summary.errors.length < MAX_REPORTED_ERRORS) {
                    summary.errors.push({
                        row: rowNumber,
                        state: normalize(
                            getCell(row, HEADER_ALIASES.state)
                        ),
                        district: normalize(
                            getCell(row, HEADER_ALIASES.district)
                        ),
                        market: normalize(
                            getCell(row, HEADER_ALIASES.market)
                        ),
                        commodity: normalize(
                            getCell(row, HEADER_ALIASES.commodity)
                        ),
                        error: rowError.message
                    });
                }
            }
        }

        const status = summary.failedRecords > 0
            ? "completed_with_errors"
            : "completed";

        await client.query(
            `UPDATE crop_price_import_log
             SET inserted_records = $1,
                 updated_records = $2,
                 failed_records = $3,
                 status = $4,
                 error_details = $5::jsonb
             WHERE id = $6`,
            [
                summary.insertedRecords,
                summary.updatedRecords,
                summary.failedRecords,
                status,
                JSON.stringify({
                    errors: summary.errors,
                    errorsTruncated:
                        summary.failedRecords > summary.errors.length
                }),
                importLogId
            ]
        );

        await client.query("COMMIT");

        return {
            importId: importLogId,
            sourceName: IMPORT_SOURCE,
            priceUnit: IMPORT_PRICE_UNIT,
            ...summary,
            errorsTruncated:
                summary.failedRecords > summary.errors.length
        };

    } catch (error) {

        await client.query("ROLLBACK");
        throw error;

    } finally {
        client.release();
    }
};


export const updateMandiCoordinates = async (
    client,
    mandiId,
    mandiName,
    districtName,
    stateName
) => {
    try {
        // Check whether coordinates already exist
        const existing = await client.query(
            `SELECT latitude, longitude
             FROM mandi
             WHERE id = $1`,
            [mandiId]
        );

        if (
            existing.rows[0]?.latitude != null &&
            existing.rows[0]?.longitude != null
        ) {
            console.log("Coordinates already exist:", {
                mandiId,
                ...existing.rows[0]
            });

            return existing.rows[0];
        }

        // Fetch coordinates from Nominatim
        const coordinates = await getMandiCoordinates(
            mandiName,
            districtName,
            stateName
        );

        if (!coordinates) {
            console.log("No coordinates found:", mandiName);
            return null;
        }

        console.log("Updating mandi coordinates:", {
            mandiId,
            mandiName,
            coordinates
        });

        // Update database
                const result = await client.query(
            `UPDATE mandi
            SET latitude = $1,
                longitude = $2,
                coordinate_accuracy = $3,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = $4
            RETURNING id, name, latitude, longitude, coordinate_accuracy`,
            [
                coordinates.latitude,
                coordinates.longitude,
                coordinates.accuracy,
                mandiId
            ]
        );
        console.log("Mandi coordinate update result:", {
            rowCount: result.rowCount,
            updatedMandi: result.rows[0] || null
        });

        return result.rows[0] || null;

    } catch (error) {
        console.error(
            `Mandi coordinate update failed for ${mandiName}:`,
            error.message
        );

        throw error;
    }
};

export const importCropPricesFromNewFormat = async ({
    buffer,
    originalname,
    importedBy = null
}) => {

    const columnPositions = {
        marketDate: 0,
        commodity: 1,
        district: 3,
        grade: 4,
        market: 5,
        maxPrice: 6,
        minPrice: 7,
        modalPrice: 8,
        state: 9,
        variety: 10
    };

    return await importCropPricesFromFileNewFormat({
        buffer,
        originalname,
        importedBy,
        columnPositions
    });
};


export const importCropPricesFromFileNewFormat = async ({
    buffer,
    originalname,
    importedBy = null,
    columnPositions = null
}) => {

    if (!buffer || !Buffer.isBuffer(buffer)) {
        const error = new Error("Uploaded file is missing.");
        error.statusCode = 400;
        throw error;
    }

    const rows = parseWorkbook(buffer, originalname);

    const client = await pool.connect();

    const summary = {
        totalRecords: rows.length,
        insertedRecords: 0,
        updatedRecords: 0,
        failedRecords: 0,
        skippedRecords: 0,
        errors: []
    };

    const stateCache = new Map();
    const districtCache = new Map();
    const cropCache = new Map();
    const mandiCache = new Map();
    const geocodingCache = new Map();

    let importLogId;

    /*
     * Read CSV values.
     *
     * Existing format:
     * Uses HEADER_ALIASES.
     *
     * New format:
     * Uses zero-based column positions.
     */
    const readCell = (row, field) => {

        if (columnPositions) {

            const position = columnPositions[field];

            if (
                position === undefined ||
                position === null
            ) {
                return undefined;
            }

            const keys = Object.keys(row);

            const columnKey = keys[position];

            return columnKey !== undefined
                ? row[columnKey]
                : undefined;
        }

        return getCell(row, HEADER_ALIASES[field]);
    };

    try {

        await client.query("BEGIN");

        const countryId = await findIndiaCountryId(client);

        const logResult = await client.query(
            `INSERT INTO crop_price_import_log
                (
                    file_name,
                    source_name,
                    price_unit,
                    total_records,
                    imported_by,
                    status
                )
             VALUES ($1, $2, $3, $4, $5, 'processing')
             RETURNING id`,
            [
                path.basename(originalname || "upload"),
                IMPORT_SOURCE,
                IMPORT_PRICE_UNIT,
                rows.length,
                importedBy
            ]
        );

        importLogId = logResult.rows[0].id;

        for (let index = 0; index < rows.length; index++) {

            const row = rows[index];
            const rowNumber = index + 2;

            await client.query(
                "SAVEPOINT crop_price_row"
            );

            try {

                // ------------------------------------
                // 1. Read CSV fields
                // ------------------------------------

                const state = normalize(
                    readCell(row, "state")
                );

                const district = normalize(
                    readCell(row, "district")
                );

                const market = normalize(
                    readCell(row, "market")
                );

                const commodity = normalize(
                    readCell(row, "commodity")
                );

                const varietyValue = normalize(
                    readCell(row, "variety")
                );

                const gradeValue = normalize(
                    readCell(row, "grade")
                );

                if (
                    !state ||
                    !district ||
                    !market ||
                    !commodity
                ) {
                    throw new Error(
                        "State, District, Market and Commodity are required."
                    );
                }

                // ------------------------------------
                // 2. Parse market date and prices
                // ------------------------------------

                const marketDate = parseMarketDate(
                    readCell(row, "marketDate")
                );

                const minPrice = parsePrice(
                    readCell(row, "minPrice"),
                    "Min price",
                    rowNumber
                );

                const maxPrice = parsePrice(
                    readCell(row, "maxPrice"),
                    "Max price",
                    rowNumber
                );

                const modalPrice = parsePrice(
                    readCell(row, "modalPrice"),
                    "Modal price",
                    rowNumber
                );

                if (
                    minPrice !== null &&
                    maxPrice !== null &&
                    minPrice > maxPrice
                ) {
                    throw new Error(
                        "Min price cannot be greater than max price."
                    );
                }

                // ------------------------------------
                // 3. Find or create state
                // ------------------------------------

                const stateId = await findOrCreateState(
                    client,
                    state,
                    countryId,
                    importedBy,
                    stateCache
                );

                // ------------------------------------
                // 4. Find or create district
                // ------------------------------------

                const districtId = await findOrCreateDistrict(
                    client,
                    stateId,
                    district,
                    importedBy,
                    districtCache
                );

                // ------------------------------------
                // 5. Find or create crop
                // Commodity_Code is NOT used.
                // ------------------------------------

                const cropId = await findOrCreateCrop(
                    client,
                    commodity,
                    IMPORT_SOURCE,
                    importedBy,
                    cropCache
                );

                // ------------------------------------
                // 6. Find or create mandi
                // ------------------------------------

                const mandiId = await findOrCreateMandi(
                    client,
                    districtId,
                    market,
                    importedBy,
                    mandiCache
                );

                // ------------------------------------
                // 7. Update mandi coordinates
                // ------------------------------------

                try {

                    const geocodingKey =
                        `${state}|${district}|${market}`
                            .toLowerCase()
                            .trim();

                    if (!geocodingCache.has(geocodingKey)) {

                        const coordinates =
                            await updateMandiCoordinates(
                                client,
                                mandiId,
                                market,
                                district,
                                state
                            );

                        geocodingCache.set(
                            geocodingKey,
                            coordinates || null
                        );
                    }

                } catch (geoError) {

                    // Geocoding failure should not stop
                    // crop-price import.

                    console.error(
                        `Mandi geocoding failed for ${market}:`,
                        geoError.message
                    );
                }

                // ------------------------------------
                // 8. Insert or update crop price
                // ------------------------------------

                const result = await upsertCropPrice(
                    client,
                    {
                        cropId,
                        mandiId,
                        marketDate,
                        variety: varietyValue || null,
                        grade: gradeValue || null,
                        minPrice,
                        maxPrice,
                        modalPrice,
                        priceUnit: IMPORT_PRICE_UNIT,
                        sourceName: IMPORT_SOURCE,
                        importedBy
                    }
                );

                if (result.inserted) {
                    summary.insertedRecords++;
                } else {
                    summary.updatedRecords++;
                }

                await client.query(
                    "RELEASE SAVEPOINT crop_price_row"
                );

            } catch (rowError) {

                // ------------------------------------
                // 9. Rollback only the failed row
                // ------------------------------------

                await client.query(
                    "ROLLBACK TO SAVEPOINT crop_price_row"
                );

                await client.query(
                    "RELEASE SAVEPOINT crop_price_row"
                );

                // Clear caches after rollback because
                // newly created records may have rolled back.

                stateCache.clear();
                districtCache.clear();
                cropCache.clear();
                mandiCache.clear();
                geocodingCache.clear();

                summary.failedRecords++;

                if (
                    summary.errors.length <
                    MAX_REPORTED_ERRORS
                ) {

                    summary.errors.push({
                        row: rowNumber,

                        state: normalize(
                            readCell(row, "state")
                        ),

                        district: normalize(
                            readCell(row, "district")
                        ),

                        market: normalize(
                            readCell(row, "market")
                        ),

                        commodity: normalize(
                            readCell(row, "commodity")
                        ),

                        error: rowError.message
                    });
                }
            }
        }

        // ------------------------------------
        // 10. Update import log
        // ------------------------------------

        const status =
            summary.failedRecords > 0
                ? "completed_with_errors"
                : "completed";

        await client.query(
            `UPDATE crop_price_import_log
             SET
                inserted_records = $1,
                updated_records = $2,
                failed_records = $3,
                status = $4,
                error_details = $5::jsonb
             WHERE id = $6`,
            [
                summary.insertedRecords,
                summary.updatedRecords,
                summary.failedRecords,
                status,
                JSON.stringify({
                    errors: summary.errors,
                    errorsTruncated:
                        summary.failedRecords >
                        summary.errors.length
                }),
                importLogId
            ]
        );

        await client.query("COMMIT");

        return {
            importId: importLogId,
            sourceName: IMPORT_SOURCE,
            priceUnit: IMPORT_PRICE_UNIT,
            ...summary,
            errorsTruncated:
                summary.failedRecords >
                summary.errors.length
        };

    } catch (error) {

        await client.query("ROLLBACK");

        throw error;

    } finally {

        client.release();
    }
};
