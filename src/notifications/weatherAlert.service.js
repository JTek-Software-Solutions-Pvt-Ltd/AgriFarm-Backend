import pool from "../config/db.js";
import { createHash } from "node:crypto";

// Adjust this import path if your IMD service has a different filename.
import {
    getImdWarnings,
    getImdNowcast
} from "../weather/imd/imd.service.js";

const ALERT_RULES = [
    {
        code: "EXTREMELY_HEAVY_RAIN",
        pattern: /extremely heavy rain|extremely heavy rainfall/i,
        title: "Extremely Heavy Rain Alert",
        priority: "critical"
    },
    {
        code: "VERY_HEAVY_RAIN",
        pattern: /very heavy rain|very heavy rainfall/i,
        title: "Very Heavy Rain Alert",
        priority: "high"
    },
    {
        code: "HEAVY_RAIN",
        pattern: /heavy rain|heavy rainfall/i,
        title: "Heavy Rain Alert",
        priority: "high"
    },
    {
        code: "CYCLONE_WARNING",
        pattern: /cyclone warning|cyclonic storm|severe cyclonic storm|very severe cyclonic storm|extremely severe cyclonic storm/i,
        title: "Cyclone Warning",
        priority: "critical"
    },
    {
        code: "CYCLONE_WATCH",
        pattern: /cyclone watch|cyclone alert/i,
        title: "Cyclone Watch",
        priority: "high"
    },
    {
        code: "THUNDERSTORM",
        pattern: /thunderstorm|thunder squall|lightning/i,
        title: "Thunderstorm Alert",
        priority: "high"
    },
    {
        code: "STRONG_WIND",
        pattern: /strong wind|gusty wind|squally wind/i,
        title: "Strong Wind Alert",
        priority: "high"
    }
];

// Convert IMD response objects into searchable text.
// This supports common array/object response wrappers.
// The exact IMD field structure should be verified using a real response.
const collectRecords = (payload, records = [], depth = 0) => {
    if (payload === null || payload === undefined || depth > 8) {
        return records;
    }

    if (Array.isArray(payload)) {
        for (const item of payload) {
            collectRecords(item, records, depth + 1);
        }
        return records;
    }

    if (typeof payload !== "object") {
        return records;
    }

    const primitiveValues = Object.values(payload)
        .filter(value =>
            value === null ||
            ["string", "number", "boolean"].includes(typeof value)
        )
        .map(value => String(value ?? "").trim())
        .filter(Boolean);

    if (primitiveValues.length) {
        records.push(payload);
    }

    for (const value of Object.values(payload)) {
        if (value && typeof value === "object") {
            collectRecords(value, records, depth + 1);
        }
    }

    return records;
};

const getRecordText = record => {
    return Object.entries(record)
        .filter(([, value]) =>
            value !== null &&
            value !== undefined &&
            ["string", "number", "boolean"].includes(typeof value)
        )
        .map(([key, value]) => `${key}: ${value}`)
        .join(" | ");
};

const isNoWarning = text => {
    return /no warning|no weather warning|nil warning|no alert/i.test(text);
};

const identifyWeatherAlert = (record) => {
    const message = getRecordText(record);

    if (!message || isNoWarning(message)) {
        return null;
    }

    const rule = ALERT_RULES.find(item =>
        item.pattern.test(message)
    );

    if (!rule) {
        return null;
    }

    return {
        alertCode: rule.code,
        title: rule.title,
        priority: rule.priority,
        message,
        rawRecord: record
    };
};

const createEventKey = (districtId, alert) => {
    const normalizedMessage = alert.message
        .toLowerCase()
        .replace(/\s+/g, " ")
        .trim();

    const hash = createHash("sha256")
        .update(normalizedMessage)
        .digest("hex")
        .substring(0, 16);

    return `IMD:${districtId}:${alert.alertCode}:${hash}`;
};

const getUniqueAlerts = (warningResponse, nowcastResponse) => {
    const candidates = [
        ...collectRecords(warningResponse),
        ...collectRecords(nowcastResponse)
    ];

    const uniqueAlerts = new Map();

    for (const record of candidates) {
        const alert = identifyWeatherAlert(record);

        if (!alert) {
            continue;
        }

        const key = `${alert.alertCode}:${alert.message.toLowerCase()}`;

        if (!uniqueAlerts.has(key)) {
            uniqueAlerts.set(key, alert);
        }
    }

    return [...uniqueAlerts.values()];
};

// Get active users grouped by IMD district.
const getActiveUserDistricts = async () => {
    const result = await pool.query(`
        SELECT
            imd_district_id,
            COUNT(*)::INTEGER AS user_count
        FROM public.users
        WHERE is_active = TRUE
          AND imd_district_id IS NOT NULL
          AND TRIM(imd_district_id::TEXT) <> ''
          AND id=3
        GROUP BY imd_district_id
        ORDER BY imd_district_id
    `);

    return result.rows;
};

// Insert one notification for each active user in the affected district.
const insertDistrictNotification = async ({
    districtId,
    alert
}) => {
    const sourceEventKey = createEventKey(districtId, alert);

    const query = `
        INSERT INTO public.notifications (
            user_id,
            notification_type,
            category,
            priority,
            title,
            message,
            action_url,
            metadata,
            source_event_key,
            created_at
        )
        SELECT
            u.id,
            'alert',
            'weather',
            $1,
            $2,
            $3,
            '/weather',
            $4::jsonb,
            $5,
            CURRENT_TIMESTAMP
        FROM public.users u
        WHERE u.is_active = TRUE
         AND u.imd_district_id::TEXT = $6::TEXT

        ON CONFLICT (user_id, source_event_key)
        WHERE source_event_key IS NOT NULL
        DO NOTHING

        RETURNING id, user_id
    `;

    const metadata = {
        alert_code: alert.alertCode,
        alert_source: "IMD",
        imd_district_id: String(districtId),
        raw_imd_record: alert.rawRecord,
        detected_at: new Date().toISOString()
    };

    const result = await pool.query(query, [
        alert.priority,
        alert.title,
        alert.message,
        JSON.stringify(metadata),
        sourceEventKey,
        String(districtId)
    ]);

    return {
        alertCode: alert.alertCode,
        districtId: String(districtId),
        notificationsCreated: result.rowCount,
        sourceEventKey
    };
};

// Main service called by controller or cron.

export const processWeatherAlerts = async () => {

    const districts = await getActiveUserDistricts();

    const summary = {
        districtsFound: districts.length,
        districtsChecked: 0,
        alertsFound: 0,
        notificationsCreated: 0,
        errors: [],
        results: []
    };

    for (const district of districts) {

        const districtId = String(district.imd_district_id);

        try {

            console.log(
                `Checking IMD weather alerts for district: ${districtId}`
            );

            // Call both IMD APIs independently.
            const responses = await Promise.allSettled([
                getImdWarnings(districtId),
                getImdNowcast(districtId)
            ]);

            // Identify API failures.
            const warningsFailed =
                responses[0].status === "rejected";

            const nowcastFailed =
                responses[1].status === "rejected";

            // Get successful API responses.
            const warningResponse = warningsFailed
                ? null
                : responses[0].value;

            const nowcastResponse = nowcastFailed
                ? null
                : responses[1].value;

            console.log(`District ${districtId} API status:`, {
                districtwarning: warningsFailed ? "FAILED" : "SUCCESS",
                districtnowcast: nowcastFailed ? "FAILED" : "SUCCESS"
            });

            // Record District Warning API error.
            if (warningsFailed) {

                console.error(
                    `District Warning API failed for ${districtId}:`,
                    responses[0].reason?.message
                );

                summary.errors.push({
                    districtId,
                    endpoint: "districtwarning",
                    message: responses[0].reason?.message ||
                        "District Warning API failed"
                });
            }

            // Record District Nowcast API error.
            if (nowcastFailed) {

                console.error(
                    `District Nowcast API failed for ${districtId}:`,
                    responses[1].reason?.message
                );

                summary.errors.push({
                    districtId,
                    endpoint: "districtnowcast",
                    message: responses[1].reason?.message ||
                        "District Nowcast API failed"
                });
            }

            // Continue only if at least one API succeeds.
            if (warningsFailed && nowcastFailed) {
                throw new Error(
                    "Both IMD Warning and Nowcast APIs failed."
                );
            }

            summary.districtsChecked++;

            // Identify alerts from available API responses.
            const alerts = getUniqueAlerts(
                warningResponse,
                nowcastResponse
            );

            summary.alertsFound += alerts.length;

            console.log(
                `District ${districtId}: ${alerts.length} alerts found`
            );

            // Insert notifications for identified alerts.
            for (const alert of alerts) {

                try {

                    const inserted = await insertDistrictNotification({
                        districtId,
                        alert
                    });

                    summary.notificationsCreated +=
                        inserted.notificationsCreated || 0;

                    summary.results.push(inserted);

                } catch (notificationError) {

                    console.error(
                        `Notification insertion failed for district ${districtId}:`,
                        notificationError.message
                    );

                    summary.errors.push({
                        districtId,
                        endpoint: "notification-insert",
                        alertCode: alert.alertCode,
                        message: notificationError.message
                    });
                }
            }

        } catch (error) {

            console.error(
                `Weather alert processing failed for district ${districtId}:`,
                error.message
            );

            summary.errors.push({
                districtId,
                message: error.message
            });
        }
    }

    console.log("Weather alert processing summary:", summary);

    return summary;
};

