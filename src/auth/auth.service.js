import crypto from "crypto";
import jwt from "jsonwebtoken";
import pool from "../config/db.js";
import { sendOTPEmail } from "../utils/email.js";

const OTP_EXPIRY_MINUTES = Number(process.env.OTP_EXPIRY_MINUTES || 5);
const OTP_RESEND_SECONDS = Number(process.env.OTP_RESEND_SECONDS || 60);
const OTP_MAX_ATTEMPTS = Number(process.env.OTP_MAX_ATTEMPTS || 5);
// SEND OTP TO REGISTERED EMAIL

const FALLBACK_EMAIL =
    process.env.OTP_FALLBACK_EMAIL || "teamjtek@gmail.com";

const normalizeMobile = (mobile) => mobile.trim();

const hashOTP = (otp) => {
    return crypto
        .createHmac("sha256", process.env.OTP_SECRET)
        .update(otp)
        .digest("hex");
};

const generateOTP = () => {
    return crypto.randomInt(100000, 1000000).toString();
};

const createToken = (user) => {
    return jwt.sign(
        {
            userId: user.id,
            mobile: user.mobile
        },
        process.env.JWT_SECRET,
        {
            expiresIn: process.env.JWT_EXPIRES_IN || "15m",
            issuer: "kissandost-api",
            audience: "kissandost-client"
        }
    );
};

// REGISTER USER


export const registerUser = async (input = {}) => {
    const client = await pool.connect();

    const normalizedMobile = normalizeMobile(input.mobile);

    const hasField = (field) =>
        Object.prototype.hasOwnProperty.call(input, field) &&
        input[field] !== undefined;

    const normalizeField = (field, value) => {
        if (value === null) return null;

        switch (field) {
            case "email":
                return value?.trim().toLowerCase() || FALLBACK_EMAIL;

            case "full_name":
            case "pincode":
                return value?.trim() || null;

            case "country_id":
                return Number(value);

            default:
                return value;
        }
    };

    let otp;
    let otpId;
    let user;
    let isNewUser = false;

    try {
        await client.query("BEGIN");

        // 1. Country ID: default India (1) for new registrations
        const countryId = hasField("country_id")
            ? normalizeField("country_id", input.country_id)
            : 1;

        if (!Number.isInteger(countryId) || countryId <= 0) {
            const error = new Error("Valid country_id is required.");
            error.statusCode = 400;
            throw error;
        }

        // 2. Validate country
        const countryResult = await client.query(
            `SELECT id
             FROM country
             WHERE id = $1
               AND country_status = 1
             LIMIT 1`,
            [countryId]
        );

        if (countryResult.rows.length === 0) {
            const error = new Error("Country not found or inactive.");
            error.statusCode = 404;
            throw error;
        }

        // 3. Try inserting a new pending user
        const insertResult = await client.query(
            `INSERT INTO users (
                mobile,
                email,
                full_name,
                crop_id,
                country_id,
                state_id,
                district_id,
                village_id,
                pincode,
                latitude,
                longitude,
                is_active
            )
            VALUES (
                $1, $2, $3, $4, $5, $6,
                $7, $8, $9, $10, $11, FALSE
            )
            ON CONFLICT (mobile) DO NOTHING
            RETURNING id`,
            [
                normalizedMobile,
                hasField("email")
                    ? normalizeField("email", input.email)
                    : FALLBACK_EMAIL,
                normalizeField("full_name", input.full_name),
                input.crop_id ?? null,
                countryId,
                input.state_id ?? null,
                input.district_id ?? null,
                input.village_id ?? null,
                normalizeField("pincode", input.pincode),
                input.latitude ?? null,
                input.longitude ?? null
            ]
        );

        let userId;

        if (insertResult.rows.length > 0) {
            // 4. New user
            userId = insertResult.rows[0].id;
            isNewUser = true;

        } else {
            // 5. Existing mobile: lock the user row
            const existingResult = await client.query(
                `SELECT id, is_active, country_id
                 FROM users
                 WHERE mobile = $1
                 FOR UPDATE`,
                [normalizedMobile]
            );

            if (!existingResult.rows.length) {
                throw new Error("Unable to retrieve registration user.");
            }

            const existingUser = existingResult.rows[0];

            userId = existingUser.id;

            // 6. Verified user: reject registration
            if (existingUser.is_active === true) {
                const existingProfile = await client.query(
                    `SELECT
                        u.id,
                        u.mobile,
                        u.email,
                        u.full_name,
                        u.crop_id,
                        c.name AS primary_crop,
                        u.country_id,
                        co.name AS country,
                        u.state_id,
                        s.name AS state_name,
                        u.district_id,
                        d.name AS district_name,
                        u.village_id,
                        v.name AS village_name,
                        u.pincode,
                        u.latitude,
                        u.longitude,
                        u.is_active,
                        u.created_at
                    FROM users u
                    LEFT JOIN crop c ON c.id = u.crop_id
                    LEFT JOIN country co ON co.id = u.country_id
                    LEFT JOIN state s ON s.id = u.state_id
                    LEFT JOIN districts d ON d.id = u.district_id
                    LEFT JOIN village v ON v.id = u.village_id
                    WHERE u.id = $1`,
                    [userId]
                );

                await client.query("COMMIT");

                return {
                    user: existingProfile.rows[0],
                    alreadyRegistered: true,
                    pendingVerification: false
                };
            }

            // 7. Pending user: update only supplied fields
            const allowedFields = [
                "email",
                "full_name",
                "crop_id",
                "country_id",
                "state_id",
                "district_id",
                "village_id",
                "pincode",
                "latitude",
                "longitude"
            ];

            const updates = [];
            const values = [];

            for (const field of allowedFields) {
                if (hasField(field)) {
                    const value = normalizeField(field, input[field]);

                    // Validate country only when supplied
                    if (field === "country_id" &&
                        (!Number.isInteger(value) || value <= 0)) {
                        const error = new Error("Valid country_id is required.");
                        error.statusCode = 400;
                        throw error;
                    }

                    values.push(value);
                    updates.push(`${field} = $${values.length}`);
                }
            }

            if (updates.length > 0) {
                values.push(userId);

                await client.query(
                    `UPDATE users
                     SET ${updates.join(", ")},
                         is_active = FALSE,
                         updated_at = CURRENT_TIMESTAMP
                     WHERE id = $${values.length}`,
                    values
                );
            }
        }

        // 8. Invalidate previous unused OTPs
        await client.query(
            `UPDATE login_otps
             SET used_at = NOW()
             WHERE user_id = $1
               AND used_at IS NULL`,
            [userId]
        );

        // 9. Generate a fresh OTP
        // Replace test OTP with generateOTP() in production.
        otp = "999999";

        const otpHash = hashOTP(otp);

        const otpResult = await client.query(
            `INSERT INTO login_otps (
                user_id,
                otp_hash,
                expires_at,
                last_sent_at
            )
            VALUES (
                $1,
                $2,
                NOW() + ($3 * INTERVAL '1 minute'),
                NOW()
            )
            RETURNING id`,
            [userId, otpHash, OTP_EXPIRY_MINUTES]
        );

        otpId = otpResult.rows[0].id;

        // 10. Fetch user with location and country names
        const userResult = await client.query(
            `SELECT
                u.id,
                u.mobile,
                u.email,
                u.full_name,
                u.crop_id,
                c.name AS primary_crop,
                u.country_id,
                co.name AS country,
                u.state_id,
                s.name AS state_name,
                u.district_id,
                d.name AS district_name,
                u.village_id,
                v.name AS village_name,
                u.pincode,
                u.latitude,
                u.longitude,
                u.is_active,
                u.created_at
            FROM users u
            LEFT JOIN crop c ON c.id = u.crop_id
            LEFT JOIN country co ON co.id = u.country_id
            LEFT JOIN state s ON s.id = u.state_id
            LEFT JOIN districts d ON d.id = u.district_id
            LEFT JOIN village v ON v.id = u.village_id
            WHERE u.id = $1`,
            [userId]
        );

        user = userResult.rows[0];

        await client.query("COMMIT");

    } catch (error) {
        await client.query("ROLLBACK").catch(() => {});
        throw error;

    } finally {
        client.release();
    }

    // 11. Send OTP after database transaction commits
    try {
        if (user.email) {
            await sendOTPEmail(user.email, otp);
        }
    } catch (error) {
        await pool.query(
            `UPDATE login_otps
             SET used_at = NOW()
             WHERE id = $1`,
            [otpId]
        );

        const emailError = new Error(
            "Unable to send OTP email. Please try again."
        );
        emailError.statusCode = 500;
        throw emailError;
    }

    return {
        user,
        alreadyRegistered: false,
        pendingVerification: true,
        isNewUser
    };
};


// SEND OTP AND AUTO-REGISTER MOBILE IF NEW
export const sendLoginOTP = async ({ mobile, email }) => {

    if (!mobile || !mobile.trim()) {
        const error = new Error("Mobile number is required.");
        error.statusCode = 400;
        throw error;
    }

    const normalizedMobile = normalizeMobile(mobile);

    // 1. Check whether mobile exists
    const userResult = await pool.query(
        `SELECT id, mobile, email, is_active
         FROM users
         WHERE mobile = $1`,
        [normalizedMobile]
    );

    // 2. Mobile number does not exist
    if (userResult.rows.length === 0) {
        const error = new Error(
            "Mobile number is not registered. Please register first."
        );
        error.statusCode = 404;
        throw error;
    }

    const user = userResult.rows[0];

    // 3. Check account verification
    if (!user.is_active) {
        const error = new Error(
            "Your account is not verified. Please complete registration first."
        );
        error.statusCode = 403;
        throw error;
    }

    // 4. Use registered email only
    const destinationEmail = user.email || FALLBACK_EMAIL;

    // 5. Check OTP resend cooldown
    const latestOTP = await pool.query(
        `SELECT last_sent_at
         FROM login_otps
         WHERE user_id = $1
           AND used_at IS NULL
         ORDER BY created_at DESC
         LIMIT 1`,
        [user.id]
    );

    if (latestOTP.rows.length) {
        const elapsedSeconds =
            (Date.now() -
                new Date(latestOTP.rows[0].last_sent_at).getTime()) / 1000;

        if (elapsedSeconds < OTP_RESEND_SECONDS) {
            const error = new Error(
                "Please wait before requesting another OTP."
            );
            error.statusCode = 429;
            throw error;
        }
    }

    // 6. Generate OTP
    //const otp = generateOTP();
    const otp='999999';
    const otpHash = hashOTP(otp);

    // 7. Invalidate previous OTPs
    await pool.query(
        `UPDATE login_otps
         SET used_at = NOW()
         WHERE user_id = $1
           AND used_at IS NULL`,
        [user.id]
    );

    // 8. Insert new OTP
    const otpResult = await pool.query(
        `INSERT INTO login_otps (
            user_id,
            otp_hash,
            expires_at,
            last_sent_at
        )
        VALUES ($1, $2, NOW() + ($3 * INTERVAL '1 minute'), NOW())
        RETURNING id`,
        [user.id, otpHash, OTP_EXPIRY_MINUTES]
    );

    try {
        // 9. Send OTP email
        await sendOTPEmail(destinationEmail, otp);

    } catch (error) {

        // Invalidate OTP if email sending fails
        await pool.query(
            `UPDATE login_otps
             SET used_at = NOW()
             WHERE id = $1`,
            [otpResult.rows[0].id]
        );

        const emailError = new Error(
            "Unable to send OTP email. Please try again."
        );
        emailError.statusCode = 500;
        throw emailError;
    }

    return {
        mobile: user.mobile,
        email: destinationEmail
    };
};


// VERIFY OTP AND GENERATE JWT
export const verifyLoginOTP = async ({ mobile, otp }) => {
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        // Find user whether active or inactive
        const userResult = await client.query(
            `SELECT id, mobile, email, is_active
             FROM users
             WHERE mobile = $1`,
            [normalizeMobile(mobile)]
        );

        if (!userResult.rows.length) {
            throw new Error("Invalid mobile number or OTP.");
        }

        const user = userResult.rows[0];

        const otpResult = await client.query(
            `SELECT id, otp_hash, expires_at, attempts
             FROM login_otps
             WHERE user_id = $1
               AND used_at IS NULL
             ORDER BY created_at DESC
             LIMIT 1
             FOR UPDATE`,
            [user.id]
        );

        if (!otpResult.rows.length) {
            throw new Error("OTP not found. Please request a new OTP.");
        }

        const otpRecord = otpResult.rows[0];

        if (new Date(otpRecord.expires_at).getTime() <= Date.now()) {

            await client.query(
                `UPDATE login_otps
                 SET used_at = NOW()
                 WHERE id = $1`,
                [otpRecord.id]
            );

            throw new Error("OTP expired. Please request a new OTP.");
        }

        if (otpRecord.attempts >= OTP_MAX_ATTEMPTS) {
            throw new Error(
                "Maximum OTP attempts reached. Request a new OTP."
            );
        }

        const submittedHash = hashOTP(otp);

        if (
            !crypto.timingSafeEqual(
                Buffer.from(submittedHash, "hex"),
                Buffer.from(otpRecord.otp_hash, "hex")
            )
        ) {

            await client.query(
                `UPDATE login_otps
                 SET attempts = attempts + 1,
                     used_at = CASE
                         WHEN attempts + 1 >= $2 THEN NOW()
                         ELSE used_at
                     END
                 WHERE id = $1`,
                [otpRecord.id, OTP_MAX_ATTEMPTS]
            );

            // Commit attempt count before returning the error
            await client.query("COMMIT");

            throw new Error("Invalid mobile number or OTP.");
        }

        // Mark OTP as verified/used
        await client.query(
            `UPDATE login_otps
             SET used_at = NOW()
             WHERE id = $1`,
            [otpRecord.id]
        );

        // Activate user only after successful OTP verification
        await client.query(
            `UPDATE users
             SET is_active = TRUE,
                 updated_at = NOW()
             WHERE id = $1`,
            [user.id]
        );

        await client.query("COMMIT");

        const token = createToken(user);

        return {
            token,
            user: {
                id: user.id,
                mobile: user.mobile,
                email: user.email,
                is_active: true
            }
        };

    } catch (error) {

        // Rollback only if transaction is still open
        await client.query("ROLLBACK").catch(() => {});

        throw error;

    } finally {
        client.release();
    }
};

export const getUserProfile = async (userId) => {
    const query = `
        SELECT
            -- Primary user details
            u.id AS user_id,
            u.full_name,
            u.photo_url,
            u.email,
            u.mobile AS phone,

            u.crop_id,
            c.name AS primary_crop,

            u.country_id,
            co.name AS country,

            u.state_id,
            s.name AS state,

            u.district_id,
            d.name AS district,

            u.village_id,
            v.name AS village,

            u.pincode,
            u.longitude,
            u.latitude,
            u.imd_district_id,
            u.city_forecast_station_code,

            -- Crop-wise farming details
            ufd.id AS farming_details_id,
            ufd.crop_id AS farming_crop_id,
            fc.name AS farming_crop,

            ufd.state_id AS farming_state_id,
            fs.name AS farming_state,

            ufd.district_id AS farming_district_id,
            fd.name AS farming_district,

            ufd.village_id AS farming_village_id,
            fv.name AS farming_village,

            ufd.pincode AS farming_pincode,

            ufd.farm_holding,
            ufd.crop_variety,
            ufd.cultivation_start_date,
            ufd.expected_harvest_date,
            ufd.farming_type,
            ufd.irrigation_method,
            ufd.soil_type,
            ufd.sowing_method,
            ufd.water_source

        FROM users u

        LEFT JOIN crop c
            ON c.id = u.crop_id

        LEFT JOIN country co
            ON co.id = u.country_id

        LEFT JOIN state s
            ON s.id = u.state_id

        LEFT JOIN districts d
            ON d.id = u.district_id

        LEFT JOIN village v
            ON v.id = u.village_id

        LEFT JOIN user_farming_details ufd
            ON ufd.user_id = u.id

        LEFT JOIN crop fc
            ON fc.id = ufd.crop_id

        LEFT JOIN state fs
            ON fs.id = ufd.state_id

        LEFT JOIN districts fd
            ON fd.id = ufd.district_id

        LEFT JOIN village fv
            ON fv.id = ufd.village_id

        WHERE u.id = $1

        ORDER BY ufd.id ASC
    `;

    const result = await pool.query(query, [userId]);

    if (result.rows.length === 0) {
        const error = new Error("User not found.");
        error.statusCode = 404;
        throw error;
    }

    const firstRow = result.rows[0];

    const farmingDetails = result.rows
        .filter(row => row.farming_details_id !== null)
        .map(row => ({
            id: row.farming_details_id,

            crop_id: row.farming_crop_id,
            crop_name: row.farming_crop,

            // Crop-wise location
            state_id: row.farming_state_id,
            state: row.farming_state,

            district_id: row.farming_district_id,
            district: row.farming_district,

            village_id: row.farming_village_id,
            village: row.farming_village,

            pincode: row.farming_pincode,

            // Crop-wise farming information
            farm_holding: row.farm_holding,
            crop_variety: row.crop_variety,
            cultivation_start_date: row.cultivation_start_date,
            expected_harvest_date: row.expected_harvest_date,
            farming_type: row.farming_type,
            irrigation_method: row.irrigation_method,
            soil_type: row.soil_type,
            sowing_method: row.sowing_method,
            water_source: row.water_source
        }));

    return {
        // Primary user details
        user_id: firstRow.user_id,
        full_name: firstRow.full_name,
        photo_url: firstRow.photo_url,
        email: firstRow.email,
        phone: firstRow.phone,

        crop_id: firstRow.crop_id,
        primary_crop: firstRow.primary_crop,

        country_id: firstRow.country_id,
        country: firstRow.country,

        state_id: firstRow.state_id,
        state: firstRow.state,

        district_id: firstRow.district_id,
        district: firstRow.district,

        village_id: firstRow.village_id,
        village: firstRow.village,

        pincode: firstRow.pincode,
        longitude: firstRow.longitude,
        latitude: firstRow.latitude,
        imd_district_id: firstRow.imd_district_id,
        city_forecast_station_code: firstRow.city_forecast_station_code,

        // Multiple crop-wise records
        farming_details: farmingDetails
    };
};


export const updateUserProfile = async (userId, profileData) => {
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const resolvedData = { ...profileData };

        // 1. Check user and get existing crop_id and country_id
        const userResult = await client.query(
            `SELECT id, crop_id, country_id
             FROM users
             WHERE id = $1`,
            [userId]
        );

        if (userResult.rows.length === 0) {
            const error = new Error("User not found.");
            error.statusCode = 404;
            throw error;
        }

        const existingUser = userResult.rows[0];

        // 2. Preserve existing country_id during partial updates
        if (resolvedData.country_id === undefined) {
            resolvedData.country_id = existingUser.country_id ?? 1;
        }

        resolvedData.country_id = Number(resolvedData.country_id);

        if (
            !Number.isInteger(resolvedData.country_id) ||
            resolvedData.country_id <= 0
        ) {
            const error = new Error("Valid country_id is required.");
            error.statusCode = 400;
            throw error;
        }

        // Validate country
        const countryResult = await client.query(
            `SELECT id
             FROM country
             WHERE id = $1
               AND country_status = 1
             LIMIT 1`,
            [resolvedData.country_id]
        );

        if (countryResult.rows.length === 0) {
            const error = new Error("Country not found or inactive.");
            error.statusCode = 404;
            throw error;
        }

        // 3. Resolve state_code to state_id
        if (profileData.state_code !== undefined) {
            const stateCode = Number(profileData.state_code);

            if (!Number.isInteger(stateCode) || stateCode <= 0) {
                const error = new Error("Valid state_code is required.");
                error.statusCode = 400;
                throw error;
            }

            const stateResult = await client.query(
                `SELECT id, country_id
                 FROM state
                 WHERE lgd_code = $1
                   AND state_status = 1
                 LIMIT 1`,
                [stateCode]
            );

            if (stateResult.rows.length === 0) {
                const error = new Error(
                    "State not found for the provided state_code."
                );
                error.statusCode = 404;
                throw error;
            }

            if (
                Number(stateResult.rows[0].country_id) !==
                resolvedData.country_id
            ) {
                const error = new Error(
                    "Selected state does not belong to the selected country."
                );
                error.statusCode = 400;
                throw error;
            }

            resolvedData.state_id = stateResult.rows[0].id;
        }

        // 4. Resolve district_code to district_id
        if (profileData.district_code !== undefined) {
            const districtCode = Number(profileData.district_code);

            if (!Number.isInteger(districtCode) || districtCode <= 0) {
                const error = new Error("Valid district_code is required.");
                error.statusCode = 400;
                throw error;
            }

            const districtResult = await client.query(
                `SELECT d.id, d.state_id, s.country_id
                 FROM districts d
                 JOIN state s ON s.id = d.state_id
                 WHERE d.lgd_code = $1
                   AND d.districts_status = 1
                   AND s.state_status = 1
                   AND s.country_id = $2
                   AND (
                       $3::INTEGER IS NULL
                       OR d.state_id = $3
                   )
                 LIMIT 1`,
                [
                    districtCode,
                    resolvedData.country_id,
                    resolvedData.state_id ?? null
                ]
            );

            if (districtResult.rows.length === 0) {
                const error = new Error(
                    "District not found for the provided district_code or it does not belong to the selected state/country."
                );
                error.statusCode = 404;
                throw error;
            }

            resolvedData.district_id = districtResult.rows[0].id;

            if (resolvedData.state_id === undefined) {
                resolvedData.state_id = districtResult.rows[0].state_id;
            }
        }

        // 5. Update users table
        // farm_holding is removed from users
        const allowedUserFields = {
            full_name: "full_name",
            photo_url: "photo_url",
            email: "email",
            mobile: "mobile",
            crop_id: "crop_id",
            country_id: "country_id",
            state_id: "state_id",
            district_id: "district_id",
            village_id: "village_id",
            pincode: "pincode",
            latitude: "latitude",
            longitude: "longitude"
        };

        const userUpdates = [];
        const userValues = [];

        for (const [field, column] of Object.entries(allowedUserFields)) {
            if (resolvedData[field] !== undefined) {
                userValues.push(resolvedData[field]);
                userUpdates.push(`${column} = $${userValues.length}`);
            }
        }

        if (userUpdates.length > 0) {
            userValues.push(userId);

            const userUpdateQuery = `
                UPDATE users
                SET ${userUpdates.join(", ")},
                    updated_at = CURRENT_TIMESTAMP
                WHERE id = $${userValues.length}
            `;

            await client.query(userUpdateQuery, userValues);
        }

        // 6. Farming details fields
        // farm_holding is now stored here
        const farmingFields = {
            crop_variety: "crop_variety",
            cultivation_start_date: "cultivation_start_date",
            expected_harvest_date: "expected_harvest_date",
            farming_type: "farming_type",
            irrigation_method: "irrigation_method",
            soil_type: "soil_type",
            sowing_method: "sowing_method",
            water_source: "water_source",
            farm_holding: "farm_holding"
        };

        const farmingUpdates = [];

        for (const field of Object.keys(farmingFields)) {
            if (profileData[field] !== undefined) {
                farmingUpdates.push(field);
            }
        }

        let farmingDetails = null;

        // 7. Insert or update farming details only when supplied
        if (farmingUpdates.length > 0) {
            const cropId =
                resolvedData.crop_id !== undefined
                    ? resolvedData.crop_id
                    : existingUser.crop_id;

            if (
                cropId === null ||
                cropId === undefined ||
                !Number.isInteger(Number(cropId)) ||
                Number(cropId) <= 0
            ) {
                const error = new Error(
                    "Valid crop_id is required to save farming details."
                );
                error.statusCode = 400;
                throw error;
            }

            const columns = ["user_id", "crop_id", ...farmingUpdates];

            const values = [
                userId,
                Number(cropId),
                ...farmingUpdates.map(field => profileData[field])
            ];

            const placeholders = values.map(
                (_, index) => `$${index + 1}`
            );

            const conflictUpdates = farmingUpdates.map(
                field => `${field} = EXCLUDED.${field}`
            );

            conflictUpdates.push("updated_at = CURRENT_TIMESTAMP");

            const farmingQuery = `
                INSERT INTO user_farming_details (
                    ${columns.join(", ")}
                )
                VALUES (${placeholders.join(", ")})
                ON CONFLICT (user_id, crop_id)
                DO UPDATE SET
                    ${conflictUpdates.join(", ")}
                RETURNING *
            `;

            const farmingResult = await client.query(
                farmingQuery,
                values
            );

            farmingDetails = farmingResult.rows[0];
        }

        // 8. Get updated user profile with country and location names
        const updatedUserResult = await client.query(
            `SELECT
                u.id AS user_id,
                u.full_name,
                u.photo_url,
                u.email,
                u.mobile AS phone,
                u.crop_id,
                u.country_id,
                co.name AS country,
                u.state_id,
                s.name AS state,
                u.district_id,
                d.name AS district,
                u.village_id,
                v.name AS village,
                u.pincode,
                u.latitude,
                u.longitude
             FROM users u
             LEFT JOIN country co ON co.id = u.country_id
             LEFT JOIN state s ON s.id = u.state_id
             LEFT JOIN districts d ON d.id = u.district_id
             LEFT JOIN village v ON v.id = u.village_id
             WHERE u.id = $1`,
            [userId]
        );

        await client.query("COMMIT");

        return {
            ...updatedUserResult.rows[0],
            farming_details: farmingDetails
        };

    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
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
