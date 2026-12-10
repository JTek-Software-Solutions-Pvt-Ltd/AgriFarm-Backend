import pool from "../config/db.js";
import XLSX from "xlsx";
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
export const getDistricts = async ({
    stateId,
    stateLgdCode
}) => {
    const result = await pool.query(
        `SELECT
            d.id,
            d.state_id,
            d.name,
            d.lgd_code
         FROM districts d
         INNER JOIN state s
            ON s.id = d.state_id
         WHERE
            (
                ($1::integer IS NOT NULL AND s.id = $1)
                OR
                ($2::integer IS NOT NULL AND s.lgd_code = $2)
            )
            AND d.districts_status = 1
            AND s.state_status = 1
         ORDER BY d.name ASC`,
        [stateId, stateLgdCode]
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


const normalizeHeader = (value) =>
    String(value || "").trim().toLowerCase();

const toInteger = (value, fieldName) => {
    const number = Number(String(value ?? "").trim());

    if (!Number.isInteger(number) || number <= 0) {
        throw new Error(`Invalid ${fieldName}: ${value}`);
    }

    return number;
};



export const uploadVillageData = async (fileBuffer) => {
    if (!fileBuffer || !Buffer.isBuffer(fileBuffer)) {
        throw new Error("Valid CSV file is required.");
    }

    const workbook = XLSX.read(fileBuffer, {
        type: "buffer",
        raw: true
    });

    const sheet = workbook.Sheets[workbook.SheetNames[0]];

    if (!sheet) {
        throw new Error("CSV file is empty.");
    }

    const rawRows = XLSX.utils.sheet_to_json(sheet, {
        defval: "",
        raw: false
    });

    if (!rawRows.length) {
        throw new Error("No village records found in CSV.");
    }

    const requiredColumns = [
        "statecode",
        "statenameenglish",
        "districtcode",
        "districtnameenglish",
        "subdistrictcode",
        "subdistrictnameenglish",
        "villagecode",
        "villagenameenglish",
        "pincode"
    ];

    const headers = Object.keys(rawRows[0]).map(normalizeHeader);

    const missingColumns = requiredColumns.filter(
        column => !headers.includes(column)
    );

    if (missingColumns.length) {
        throw new Error(
            `Missing CSV columns: ${missingColumns.join(", ")}`
        );
    }

    // Normalize all CSV records.
    const normalizedRows = rawRows.map(row => {
        const normalized = {};

        for (const [key, value] of Object.entries(row)) {
            normalized[normalizeHeader(key)] = value;
        }

        return {
            stateCode: toInteger(normalized.statecode, "stateCode"),
            stateName: String(normalized.statenameenglish).trim(),

            districtCode: toInteger(
                normalized.districtcode,
                "districtCode"
            ),
            districtName: String(
                normalized.districtnameenglish
            ).trim(),

            subdistrictCode: toInteger(
                normalized.subdistrictcode,
                "subdistrictCode"
            ),
            subdistrictName: String(
                normalized.subdistrictnameenglish
            ).trim(),

            villageCode: toInteger(
                normalized.villagecode,
                "villageCode"
            ),
            villageName: String(
                normalized.villagenameenglish
            ).trim(),

            pincode: String(
                normalized.pincode || ""
            ).trim() || null
        };
    });

    // Remove duplicate village codes.
    // Different pincodes are allowed for the same village.
    // Keep the first non-empty pincode.
    const villageMap = new Map();
    const conflictingVillages = new Map();
    const differentPincodes = [];

    for (const row of normalizedRows) {
        const existing = villageMap.get(row.villageCode);

        if (!existing) {
            villageMap.set(row.villageCode, { ...row });
            continue;
        }

        // Compare village identity details, excluding pincode.
        const existingDetails = [
            existing.stateCode,
            existing.districtCode,
            existing.subdistrictCode,
            existing.villageName,
            existing.subdistrictName
        ];

        const currentDetails = [
            row.stateCode,
            row.districtCode,
            row.subdistrictCode,
            row.villageName,
            row.subdistrictName
        ];

        if (
            JSON.stringify(existingDetails) !==
            JSON.stringify(currentDetails)
        ) {
            conflictingVillages.set(row.villageCode, {
                village_code: row.villageCode,
                existing_record: existing,
                duplicate_record: row
            });

            continue;
        }

        // Log different pincodes for the same village.
        if (
            existing.pincode &&
            row.pincode &&
            existing.pincode !== row.pincode
        ) {
            differentPincodes.push({
                village_code: row.villageCode,
                village_name: row.villageName,
                first_pincode: existing.pincode,
                duplicate_pincode: row.pincode
            });
        }

        // If the first record has no pincode, use the next non-empty one.
        if (!existing.pincode && row.pincode) {
            existing.pincode = row.pincode;
        }
    }

    // Log different pincodes.
    if (differentPincodes.length) {
        console.log("Village codes with different pincodes:");

        console.table(differentPincodes);
    }

    // Reject genuine village mapping conflicts.
    if (conflictingVillages.size) {
        console.log(
            "Conflicting Village Codes:",
            [...conflictingVillages.keys()]
        );

        console.table(
            [...conflictingVillages.values()].map(item => ({
                village_code: item.village_code,
                first_district: item.existing_record.districtName,
                second_district: item.duplicate_record.districtName,
                first_subdistrict: item.existing_record.subdistrictName,
                second_subdistrict: item.duplicate_record.subdistrictName,
                first_village: item.existing_record.villageName,
                second_village: item.duplicate_record.villageName
            }))
        );

        const error = new Error(
            "Duplicate village codes have different district, subdistrict or village details."
        );

        error.statusCode = 422;
        error.conflicting_villages = [
            ...conflictingVillages.values()
        ];

        throw error;
    }

    const rows = [...villageMap.values()];

    const duplicateRowsRemoved = rawRows.length - rows.length;

    // A state-wise upload must contain exactly one state.
    const stateCodes = [
        ...new Set(rows.map(row => row.stateCode))
    ];

    if (stateCodes.length !== 1) {
        throw new Error(
            "Upload one state's village CSV at a time."
        );
    }

    const stateCode = stateCodes[0];

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        // Find state by official LGD code.
        const stateResult = await client.query(
            `
            SELECT id, name, lgd_code
            FROM state
            WHERE lgd_code = $1
              AND state_status = 1
            LIMIT 1
            `,
            [stateCode]
        );

        if (!stateResult.rows.length) {
            throw new Error(
                `Active state not found for LGD code ${stateCode}.`
            );
        }

        const state = stateResult.rows[0];

        // Get active districts belonging to this state.
        const districtResult = await client.query(
            `
            SELECT id, name, lgd_code
            FROM districts
            WHERE state_id = $1
              AND districts_status = 1
              AND lgd_code IS NOT NULL
            `,
            [state.id]
        );

        const districtMap = new Map(
            districtResult.rows.map(district => [
                Number(district.lgd_code),
                district
            ])
        );

        // Validate every district before inserting anything.
        const unmatchedDistricts = new Map();

        for (const row of rows) {
            if (!districtMap.has(row.districtCode)) {
                unmatchedDistricts.set(row.districtCode, {
                    district_code: row.districtCode,
                    district_name: row.districtName
                });
            }
        }

        if (unmatchedDistricts.size) {
            const error = new Error(
                "Some CSV district LGD codes are not mapped to active districts."
            );

            error.statusCode = 422;
            error.unmatched_districts = [
                ...unmatchedDistricts.values()
            ];

            throw error;
        }

        let processed = 0;

        for (const row of rows) {
            const district = districtMap.get(row.districtCode);

            await client.query(
                `
                INSERT INTO public.village (
                    id,
                    district_id,
                    name,
                    village_status,
                    created_by,
                    updated_by,
                    created_at,
                    updated_at,
                    lgd_code,
                    subdistrict_lgd_code,
                    subdistrict_name,
                    pincode
                )
                VALUES (
                    nextval('village_id_seq'::regclass),
                    $1, $2, 1, NULL, NULL,
                    CURRENT_TIMESTAMP,
                    CURRENT_TIMESTAMP,
                    $3, $4, $5, $6
                )
                ON CONFLICT (lgd_code)
                WHERE lgd_code IS NOT NULL
                DO UPDATE SET
                    district_id = EXCLUDED.district_id,
                    name = EXCLUDED.name,
                    village_status = 1,
                    subdistrict_lgd_code =
                        EXCLUDED.subdistrict_lgd_code,
                    subdistrict_name = EXCLUDED.subdistrict_name,
                    pincode = COALESCE(
                        EXCLUDED.pincode,
                        public.village.pincode
                    ),
                    updated_at = CURRENT_TIMESTAMP
                `,
                [
                    district.id,
                    row.villageName,
                    row.villageCode,
                    row.subdistrictCode,
                    row.subdistrictName,
                    row.pincode
                ]
            );

            processed++;
        }

        await client.query("COMMIT");

        return {
            state_id: state.id,
            state_lgd_code: state.lgd_code,
            state_name: state.name,
            total_records: rawRows.length,
            duplicate_rows_removed: duplicateRowsRemoved,
            different_pincode_records: differentPincodes.length,
            unique_records: rows.length,
            processed_records: processed
        };

    } catch (error) {
        await client.query("ROLLBACK");
        throw error;

    } finally {
        client.release();
    }
};


export const getVillages = async ({
    stateId = null,
    districtId = null,
    pincode = null
}) => {
    const query = `
        SELECT
            v.id,
            v.district_id,
            d.state_id,
            v.name AS village_name,
            v.lgd_code AS village_lgd_code,
            v.subdistrict_lgd_code,
            v.subdistrict_name,
            v.pincode,
            d.name as district_name,
            s.name as state_name
        FROM village v
        JOIN districts d
            ON d.id = v.district_id
        JOIN state s
            ON s.id = d.state_id
        WHERE ($1::INTEGER IS NULL OR d.state_id = $1)
          AND ($2::INTEGER IS NULL OR d.id = $2)
          AND ($3::VARCHAR IS NULL OR v.pincode = $3)
          AND v.village_status = 1
          AND d.districts_status = 1
          AND s.state_status = 1
        ORDER BY v.name ASC
    `;

    const result = await pool.query(query, [
        stateId,
        districtId,
        pincode
    ]);

    return result.rows;
};

