
import pool from "../config/db.js";
import { createHash } from "node:crypto";

import {
    getImdNowcast
} from "../weather/imd/imd.service.js";

import {
    getCurrentWeather,
    getHourlyWeather
} from "../weather/weather.service.js";

// =====================================================
// CONFIGURATION
// =====================================================

// Keep 3 while testing.
// Change to null to process all active users in production.
const TEST_USER_ID = 3;

// Nearby farmers are grouped by rounded coordinates.
// Two decimal places are approximately 1.1 km latitude.
const COORDINATE_PRECISION = 2;

// Open-Meteo initial alert thresholds.
// These are operational thresholds, not official IMD categories.
const RAIN_THRESHOLDS = {
    moderate: 2.5,
    heavy: 7.5,
    probability: 60
};

const WIND_THRESHOLDS = {
    speed: 50,
    gust: 70
};

// =====================================================
// IMD TEXT ALERT RULES
// =====================================================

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

// =====================================================
// COMMON HELPERS
// =====================================================

const normalizeName = (value) => {
    return String(value || "")
        .toLowerCase()
        .replace(/\bdistrict\b/g, "")
        .replace(/[^a-z0-9]/g, "");
};

const normalizeDistrict = (value) => {
    const normalized = normalizeName(value);

    const aliases = {
        sripottisriramulunellore: "nellore",
        spsrnellore: "nellore"
    };

    return aliases[normalized] || normalized;
};

const createHashValue = (value) => {
    return createHash("sha256")
        .update(String(value))
        .digest("hex")
        .substring(0, 20);
};

const isValidCoordinates = (latitude, longitude) => {
    return (
        Number.isFinite(Number(latitude)) &&
        Number.isFinite(Number(longitude)) &&
        Number(latitude) >= -90 &&
        Number(latitude) <= 90 &&
        Number(longitude) >= -180 &&
        Number(longitude) <= 180
    );
};

// =====================================================
// COLLECT RECORDS FROM IMD RESPONSE
// =====================================================

const collectRecords = (payload, records = [], depth = 0) => {
    if (
        payload === null ||
        payload === undefined ||
        depth > 8
    ) {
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

    const primitiveValues = Object.values(payload).filter(
        value =>
            value === null ||
            ["string", "number", "boolean"].includes(typeof value)
    );

    if (primitiveValues.length > 0) {
        records.push(payload);
    }

    for (const value of Object.values(payload)) {
        if (value && typeof value === "object") {
            collectRecords(value, records, depth + 1);
        }
    }

    return records;
};

const getRecordText = (record) => {
    return Object.entries(record)
        .filter(([, value]) =>
            value !== null &&
            value !== undefined &&
            ["string", "number", "boolean"].includes(typeof value)
        )
        .map(([key, value]) => `${key}: ${value}`)
        .join(" | ");
};

const isNoWarning = (message) => {
    return /no warning|no weather warning|nil warning|no alert/i
        .test(message);
};

// =====================================================
// IMD NUMERIC NOWCAST CATEGORY MAPPING
// =====================================================

// cat1 = No Weather.
// Do not generate a notification for cat1.
//
// Other category values are treated as active when > 0.
// cat16 is a text message category.

const IMD_CATEGORY_RULES = {
    cat2: {
        code: "LIGHT_RAIN",
        title: "Light Rain Alert",
        priority: "normal",
        message: "IMD reports light rainfall."
    },
    cat4: {
        code: "THUNDERSTORM",
        title: "Thunderstorm Alert",
        priority: "high",
        message: "IMD reports light thunderstorms."
    },
    cat5: {
        code: "DUST_STORM",
        title: "Dust Storm Alert",
        priority: "high",
        message: "IMD reports a dust storm."
    },
    cat6: {
        code: "LIGHTNING",
        title: "Lightning Alert",
        priority: "high",
        message: "IMD reports a lightning risk."
    },
    cat7: {
        code: "MODERATE_RAIN",
        title: "Moderate Rain Alert",
        priority: "normal",
        message: "IMD reports moderate rainfall."
    },
    cat9: {
        code: "THUNDERSTORM",
        title: "Thunderstorm Alert",
        priority: "high",
        message: "IMD reports moderate thunderstorms."
    },
    cat10: {
        code: "DUST_STORM",
        title: "Dust Storm Alert",
        priority: "high",
        message: "IMD reports a moderate dust storm."
    },
    cat11: {
        code: "LIGHTNING",
        title: "Lightning Alert",
        priority: "high",
        message: "IMD reports a moderate lightning risk."
    },
    cat12: {
        code: "HEAVY_RAIN",
        title: "Heavy Rain Alert",
        priority: "high",
        message: "IMD reports heavy rainfall."
    },
    cat14: {
        code: "THUNDERSTORM",
        title: "Severe Thunderstorm Alert",
        priority: "critical",
        message: "IMD reports severe thunderstorms."
    },
    cat15: {
        code: "THUNDERSTORM",
        title: "Very Severe Thunderstorm Alert",
        priority: "critical",
        message: "IMD reports very severe thunderstorms."
    },
    cat17: {
        code: "HAIL",
        title: "Hailstorm Alert",
        priority: "high",
        message: "IMD reports hail."
    },
    cat18: {
        code: "DUST_STORM",
        title: "Severe Dust Storm Alert",
        priority: "critical",
        message: "IMD reports a severe dust storm."
    },
    cat19: {
        code: "LIGHTNING",
        title: "Lightning Alert",
        priority: "critical",
        message: "IMD reports a high lightning probability."
    }
};

// =====================================================
// IDENTIFY IMD ALERTS
// =====================================================

const identifyImdAlerts = (record) => {
    const alerts = [];
    const message = getRecordText(record);

    if (!message || isNoWarning(message)) {
        return alerts;
    }

    // Check numeric Nowcast categories.
    for (const [category, rule] of Object.entries(IMD_CATEGORY_RULES)) {
        const value = Number(record[category]);

        if (
            record[category] !== undefined &&
            Number.isFinite(value) &&
            value > 0
        ) {
            alerts.push({
                alertCode: rule.code,
                title: rule.title,
                priority: rule.priority,
                message: rule.message,
                rawRecord: record
            });
        }
    }

    // Check text-based warnings and messages.
    const textRule = ALERT_RULES.find(rule =>
        rule.pattern.test(message)
    );

    if (textRule) {
        alerts.push({
            alertCode: textRule.code,
            title: textRule.title,
            priority: textRule.priority,
            message,
            rawRecord: record
        });
    }

    return alerts;
};

const getUniqueAlerts = (response) => {
    const records = collectRecords(response);
    const uniqueAlerts = new Map();

    for (const record of records) {
        const alerts = identifyImdAlerts(record);

        for (const alert of alerts) {
            const key =
                `${alert.alertCode}:${alert.message.toLowerCase()}`;

            if (!uniqueAlerts.has(key)) {
                uniqueAlerts.set(key, alert);
            }
        }
    }

    return [...uniqueAlerts.values()];
};

// =====================================================
// VERIFY IMD DISTRICT RESPONSE
// =====================================================

const validateImdDistrictResponse = (
    response,
    expectedDistrictName
) => {
    const records = collectRecords(response);

    if (!records.length) {
        return {
            valid: false,
            reason: "IMD returned an empty response."
        };
    }

    const districtRecords = records.filter(record =>
        record.State_District ||
        record.District ||
        record.district
    );

    if (!districtRecords.length) {
        return {
            valid: false,
            reason: "IMD response does not contain a district name."
        };
    }

    const expected = normalizeDistrict(expectedDistrictName);

    const matched = districtRecords.some(record => {
        const actual =
            record.State_District ||
            record.District ||
            record.district;

        return normalizeDistrict(actual) === expected;
    });

    if (!matched) {
        const receivedDistricts = districtRecords.map(record =>
            record.State_District ||
            record.District ||
            record.district
        );

        return {
            valid: false,
            reason: "IMD district does not match the user's district.",
            receivedDistricts
        };
    }

    return {
        valid: true
    };
};

// =====================================================
// GET ACTIVE FARMERS WITH COORDINATES
// =====================================================

const getActiveUsers = async () => {
    const params = [];
    let testCondition = "";

    if (TEST_USER_ID !== null) {
        params.push(TEST_USER_ID);
        testCondition = `AND u.id = $${params.length}`;
    }

    const result = await pool.query(
        `
        SELECT
                u.id AS user_id,
                u.latitude,
                u.longitude,
                u.district_id,
                d.name AS district_name,
                d.imd_district_id,
                s.name AS state_name
            FROM users u
            LEFT JOIN districts d
                ON d.id = u.district_id
            LEFT JOIN state s
                ON s.id = d.state_id
            WHERE u.is_active = TRUE
            AND u.latitude IS NOT NULL
            AND u.longitude IS NOT NULL
            AND d.districts_status = 1;
        `,
        params
    );

    return result.rows.filter(user =>
        isValidCoordinates(user.latitude, user.longitude)
    );
};

// =====================================================
// GROUP USERS BY IMD DISTRICT
// =====================================================

const groupUsersByDistrict = (users) => {
    const groups = new Map();

    for (const user of users) {
        const districtId = user.imd_district_id
            ? String(user.imd_district_id).trim()
            : "";

        if (!districtId) {
            continue;
        }

        const key = [
            districtId,
            normalizeDistrict(user.district_name)
        ].join(":");

        if (!groups.has(key)) {
            groups.set(key, {
                districtId,
                districtName: user.district_name,
                stateName: user.state_name,
                users: []
            });
        }

        groups.get(key).users.push(user);
    }

    return [...groups.values()];
};

// =====================================================
// GROUP USERS BY COORDINATES
// =====================================================

const groupUsersByCoordinates = (users) => {
    const groups = new Map();

    for (const user of users) {
        const latitude = Number(user.latitude);
        const longitude = Number(user.longitude);

        if (!isValidCoordinates(latitude, longitude)) {
            continue;
        }

        const key = [
            latitude.toFixed(COORDINATE_PRECISION),
            longitude.toFixed(COORDINATE_PRECISION)
        ].join("_");

        if (!groups.has(key)) {
            groups.set(key, {
                latitude,
                longitude,
                userIds: [],
                districtId: user.imd_district_id
                    ? String(user.imd_district_id)
                    : null
            });
        }

        groups.get(key).userIds.push(user.user_id);
    }

    return [...groups.values()];
};

// =====================================================
// CREATE EVENT KEY
// =====================================================

const createImdEventKey = (districtId, alert) => {
    const hash = createHashValue(
        alert.message.toLowerCase().replace(/\s+/g, " ").trim()
    );

    return `IMD:${districtId}:${alert.alertCode}:${hash}`;
};

const createOpenMeteoEventKey = ({
    districtId,
    latitude,
    longitude,
    alert
}) => {
    const date = new Date().toISOString().slice(0, 10);

    const locationHash = createHashValue(
        `${latitude.toFixed(2)}:${longitude.toFixed(2)}`
    );

    return [
        "OPENMETEO",
        districtId || "NO_DISTRICT",
        locationHash,
        alert.alertCode,
        date
    ].join(":");
};

// =====================================================
// INSERT IMD NOTIFICATIONS
// =====================================================

const insertImdNotification = async ({
    users,
    districtId,
    alert
}) => {
    const userIds = users.map(user => user.user_id);

    if (!userIds.length) {
        return {
            notificationsCreated: 0
        };
    }

    const sourceEventKey = createImdEventKey(
        districtId,
        alert
    );

    const metadata = {
        alert_code: alert.alertCode,
        alert_source: "IMD",
        imd_district_id: String(districtId),
        raw_imd_record: alert.rawRecord,
        detected_at: new Date().toISOString()
    };

    const result = await pool.query(
        `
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
        WHERE u.id = ANY($6::BIGINT[])
          AND u.is_active = TRUE

        ON CONFLICT (user_id, source_event_key)
        WHERE source_event_key IS NOT NULL
        DO NOTHING

        RETURNING id, user_id
        `,
        [
            alert.priority,
            alert.title,
            alert.message,
            JSON.stringify(metadata),
            sourceEventKey,
            userIds
        ]
    );

    return {
        source: "IMD",
        alertCode: alert.alertCode,
        districtId: String(districtId),
        notificationsCreated: result.rowCount,
        sourceEventKey
    };
};

// =====================================================
// OPEN-METEO ALERT DETECTION
// =====================================================

const getOpenMeteoAlerts = (
    currentResponse,
    hourlyResponse
) => {
    const alerts = [];

    const current = currentResponse?.current || {};
    const hourly = hourlyResponse?.hourly || {};

    const precipitation =
        hourly.precipitation || [];

    const probabilities =
        hourly.precipitation_probability || [];

    const weatherCodes =
        hourly.weather_code || [];

    const windSpeeds =
        hourly.wind_speed_10m || [];

    const maxRainfall = Math.max(
        0,
        ...precipitation
            .map(Number)
            .filter(Number.isFinite)
    );

    const maxProbability = Math.max(
        0,
        ...probabilities
            .map(Number)
            .filter(Number.isFinite)
    );

    // Heavy rainfall.
    if (
        maxRainfall >= RAIN_THRESHOLDS.heavy &&
        maxProbability >= RAIN_THRESHOLDS.probability
    ) {
        alerts.push({
            alertCode: "HEAVY_RAIN",
            title: "Heavy Rain Alert",
            priority: "high",
            message:
                `Heavy rainfall is forecast. ` +
                `Maximum hourly precipitation: ${maxRainfall} mm. ` +
                `Precipitation probability: ${maxProbability}%.`
        });
    } else if (
        maxRainfall >= RAIN_THRESHOLDS.moderate &&
        maxProbability >= RAIN_THRESHOLDS.probability
    ) {
        alerts.push({
            alertCode: "MODERATE_RAIN",
            title: "Rain Alert",
            priority: "normal",
            message:
                `Rainfall is forecast. ` +
                `Maximum hourly precipitation: ${maxRainfall} mm. ` +
                `Precipitation probability: ${maxProbability}%.`
        });
    }

    // WMO thunderstorm codes: 95, 96, 99.
    const thunderstormCodes = [95, 96, 99];

    const thunderstormForecast = weatherCodes.some(code =>
        thunderstormCodes.includes(Number(code))
    );

    const currentThunderstorm = thunderstormCodes.includes(
        Number(current.weather_code)
    );

    if (thunderstormForecast || currentThunderstorm) {
        alerts.push({
            alertCode: "THUNDERSTORM",
            title: "Thunderstorm Alert",
            priority: "high",
            message:
                "Thunderstorm conditions are forecast for your area. " +
                "Please take necessary precautions."
        });
    }

    // Wind speed is returned in km/h by default.
    const maxWindSpeed = Math.max(
        Number(current.wind_speed_10m) || 0,
        ...windSpeeds
            .map(Number)
            .filter(Number.isFinite)
    );

    const currentWindGust =
        Number(current.wind_gusts_10m) || 0;

    if (
        maxWindSpeed >= WIND_THRESHOLDS.speed ||
        currentWindGust >= WIND_THRESHOLDS.gust
    ) {
        alerts.push({
            alertCode: "STRONG_WIND",
            title: "Strong Wind Alert",
            priority: "high",
            message:
                `Strong winds are forecast. ` +
                `Maximum wind speed: ${maxWindSpeed} km/h.`
        });
    }

    return alerts;
};

// =====================================================
// INSERT OPEN-METEO NOTIFICATIONS
// =====================================================

const insertOpenMeteoNotification = async ({
    userIds,
    districtId,
    latitude,
    longitude,
    alert
}) => {
    if (!userIds.length) {
        return {
            notificationsCreated: 0
        };
    }

    const sourceEventKey = createOpenMeteoEventKey({
        districtId,
        latitude,
        longitude,
        alert
    });

    const metadata = {
        alert_code: alert.alertCode,
        alert_source: "OPEN_METEO",
        imd_district_id: districtId || null,
        latitude,
        longitude,
        detected_at: new Date().toISOString()
    };

    const result = await pool.query(
        `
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
        WHERE u.id = ANY($6::BIGINT[])
          AND u.is_active = TRUE

        ON CONFLICT (user_id, source_event_key)
        WHERE source_event_key IS NOT NULL
        DO NOTHING

        RETURNING id, user_id
        `,
        [
            alert.priority,
            alert.title,
            alert.message,
            JSON.stringify(metadata),
            sourceEventKey,
            userIds
        ]
    );

    return {
        source: "OPEN_METEO",
        alertCode: alert.alertCode,
        districtId: districtId || null,
        latitude,
        longitude,
        notificationsCreated: result.rowCount,
        sourceEventKey
    };
};

// =====================================================
// PROCESS OPEN-METEO WEATHER FOR COORDINATE GROUPS
// =====================================================

const processOpenMeteoFallback = async (
    users,
    districtId = null
) => {
    const groups = groupUsersByCoordinates(users);

    const summary = {
        source: "OPEN_METEO",
        coordinateGroupsChecked: 0,
        alertsFound: 0,
        notificationsCreated: 0,
        errors: []
    };

    for (const group of groups) {
        try {
            console.log(
                "Fetching Open-Meteo weather:",
                {
                    latitude: group.latitude,
                    longitude: group.longitude
                }
            );

            const coordinates = {
                latitude: group.latitude,
                longitude: group.longitude
            };

            const [
                currentResponse,
                hourlyResponse
            ] = await Promise.all([
                getCurrentWeather(coordinates),
                getHourlyWeather(coordinates)
            ]);

            summary.coordinateGroupsChecked++;

            const alerts = getOpenMeteoAlerts(
                currentResponse,
                hourlyResponse
            );

            summary.alertsFound += alerts.length;

            console.log(
                `Open-Meteo alerts found: ${alerts.length}`
            );

            for (const alert of alerts) {
                const inserted =
                    await insertOpenMeteoNotification({
                        userIds: group.userIds,
                        districtId:
                            districtId || group.districtId,
                        latitude: group.latitude,
                        longitude: group.longitude,
                        alert
                    });

                summary.notificationsCreated +=
                    inserted.notificationsCreated || 0;
            }

        } catch (error) {
            console.error(
                "Open-Meteo processing failed:",
                error.message
            );

            summary.errors.push({
                latitude: group.latitude,
                longitude: group.longitude,
                message: error.message
            });
        }
    }

    return summary;
};

// =====================================================
// MAIN WEATHER ALERT PROCESSING
// =====================================================


export const processWeatherAlerts = async () => {
    const users = await getActiveUsers();

    const summary = {
        usersFound: users.length,
        districtsFound: 0,
        districtsChecked: 0,
        imdAlertsFound: 0,
        openMeteoAlertsFound: 0,
        notificationsCreated: 0,
        fallbackDistricts: 0,
        coordinateGroupsChecked: 0,
        usersWithoutImdMapping: 0,
        errors: [],
        results: []
    };

    if (!users.length) {
        console.log(
            "No active users with valid coordinates found."
        );

        return summary;
    }

    // Group users by unique IMD district ID.
    // Never group using local district ID or LGD code.
    const districtGroups = groupUsersByDistrict(users);

    summary.districtsFound = districtGroups.length;

    // Track users already processed.
    const processedUserIds = new Set();

    // Process each unique IMD district.
    for (const district of districtGroups) {
        const districtId = String(
            district.districtId || ""
        ).trim();

        if (!districtId) {
            continue;
        }

        console.log(
            `Checking IMD Nowcast for district ${districtId}:`,
            district.districtName
        );

        try {
            const nowcastResponse =
                await getImdNowcast(districtId);

            /*
             * A single IMD district ID may be associated
             * with multiple local district records.
             *
             * Validate against all local district names
             * represented in this group.
             */
            const districtNames = [
                district.districtName,
                ...district.users.map(user =>
                    user.district_name
                )
            ].filter(Boolean);

            const uniqueDistrictNames = [
                ...new Set(districtNames)
            ];

            const validations = uniqueDistrictNames.map(
                districtName =>
                    validateImdDistrictResponse(
                        nowcastResponse,
                        districtName
                    )
            );

            const validMapping = validations.some(
                validation => validation.valid
            );

            if (!validMapping) {
                const reasons = validations
                    .map(validation => validation.reason)
                    .filter(Boolean);

                throw new Error(
                    reasons.join("; ") ||
                    "IMD district name validation failed."
                );
            }

            summary.districtsChecked++;

            // Mark users as processed after successful IMD response.
            for (const user of district.users) {
                processedUserIds.add(user.user_id);
            }

            const alerts = getUniqueAlerts(nowcastResponse);

            summary.imdAlertsFound += alerts.length;

            console.log(
                `IMD district ${districtId}: ${alerts.length} alerts found`
            );

            // Insert IMD notifications.
            for (const alert of alerts) {
                try {
                    const inserted =
                        await insertImdNotification({
                            users: district.users,
                            districtId,
                            alert
                        });

                    summary.notificationsCreated +=
                        inserted.notificationsCreated || 0;

                    summary.results.push(inserted);

                } catch (error) {
                    summary.errors.push({
                        districtId,
                        source: "IMD",
                        alertCode: alert.alertCode,
                        message: error.message
                    });
                }
            }

            // A valid IMD response with no warning is
            // considered a successful check.
            // Do not automatically treat it as an API failure.

        } catch (imdError) {
            console.error(
                `IMD unavailable or district mismatch for ${districtId}:`,
                imdError.message
            );

            summary.fallbackDistricts++;

            try {
                // Use Open-Meteo for this district's users.
                const fallbackResult =
                    await processOpenMeteoFallback(
                        district.users,
                        districtId
                    );

                summary.coordinateGroupsChecked +=
                    fallbackResult.coordinateGroupsChecked || 0;

                summary.openMeteoAlertsFound +=
                    fallbackResult.alertsFound || 0;

                summary.notificationsCreated +=
                    fallbackResult.notificationsCreated || 0;

                summary.errors.push(
                    ...(fallbackResult.errors || []).map(error => ({
                        districtId,
                        source: "OPEN_METEO",
                        ...error
                    }))
                );

                summary.results.push(fallbackResult);

            } catch (fallbackError) {
                summary.errors.push({
                    districtId,
                    source: "OPEN_METEO",
                    message: fallbackError.message
                });
            }

            // Prevent duplicate processing in the next step.
            for (const user of district.users) {
                processedUserIds.add(user.user_id);
            }
        }
    }

    /*
     * Process users who were not handled by an IMD group.
     *
     * This includes:
     * 1. Users without an IMD district ID.
     * 2. Users with an invalid or unusable IMD mapping.
     * 3. Users not included in the IMD grouping.
     */
    const usersWithoutImdMapping = users.filter(user =>
        !processedUserIds.has(user.user_id)
    );

    summary.usersWithoutImdMapping =
        usersWithoutImdMapping.length;

    if (usersWithoutImdMapping.length > 0) {
        console.log(
            `Processing ${usersWithoutImdMapping.length} unprocessed users using Open-Meteo.`
        );

        try {
            const fallbackResult =
                await processOpenMeteoFallback(
                    usersWithoutImdMapping
                );

            summary.coordinateGroupsChecked +=
                fallbackResult.coordinateGroupsChecked || 0;

            summary.openMeteoAlertsFound +=
                fallbackResult.alertsFound || 0;

            summary.notificationsCreated +=
                fallbackResult.notificationsCreated || 0;

            summary.errors.push(
                ...(fallbackResult.errors || [])
            );

            summary.results.push(fallbackResult);

        } catch (fallbackError) {
            summary.errors.push({
                source: "OPEN_METEO",
                message: fallbackError.message
            });
        }
    }

    console.log(
        "Weather alert processing summary:",
        JSON.stringify(summary, null, 2)
    );

    return summary;
};

