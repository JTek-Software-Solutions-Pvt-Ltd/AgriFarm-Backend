
import { authSchemas, authPaths } from "../auth/auth.dto.js";
import { cropSchemas, cropPaths } from "../crop/crop.dto.js";
import { cropPriceImportPaths,nearestMandiPaths,cropPriceComparisonSchemas, cropPriceComparisonPaths} from "../cropPrice/cropPrice.dto.js";
import { locationSchemas,locationPaths} from "../location/location.dto.js";
import {
    cropCalendarSchemas,
    cropCalendarPaths
} from "../cropCalendar/cropCalendar.dto.js";
import {
    weatherSchemas,
    weatherPaths
} from "../weather/weather.dto.js";

import {
    imdSchemas,
    imdPaths
} from "../weather/imd/imd.dto.js";

import {
    mandiSchemas,
    mandiPaths
} from "../mandi/mandi.dto.js";

import {
    notificationSchemas,
    notificationPaths
} from "../notifications/notification.dto.js";

const swaggerSpec = {
    openapi: "3.0.3",

    info: {
        title: "AgriFarm Backend API",
        version: "1.0.0",
        description: "AgriFarm API Documentation"
    },

    servers: [
        {
            url: process.env.BACKEND_URL
        }
    ],

    security: [
        {
            bearerAuth: []
        }
    ],

    tags: [
        {
            name: "Authentication",
            description: "Authentication APIs"
        },
        {
            name: "IMD Weather",
            description: "India Meteorological Department Weather APIs"
        },
        {
            name: "Crop Price",
            description: "Crop price import and historical market prices"
        },
        {
            name: "Mandi",
            description: "Mandi price data.gov.in integration and automated imports"
        }
    ],

    components: {
        securitySchemes: {
            bearerAuth: {
                type: "http",
                scheme: "bearer",
                bearerFormat: "JWT"
            }
        },

        schemas: {
            ...authSchemas,
            ...cropSchemas,
            ...weatherSchemas,
            ...imdSchemas,
            ...locationSchemas,
            ...cropPriceComparisonSchemas,
            ...cropCalendarSchemas,
            ...mandiSchemas,
            ...notificationSchemas
            
        }
    },

    paths: {
        ...authPaths,
        ...cropPaths,
        ...weatherPaths,
        ...imdPaths,
        ...cropPriceImportPaths,
        ...nearestMandiPaths,
        ...locationPaths,
        ...cropPriceComparisonPaths,
        ...cropCalendarPaths,
        ...mandiPaths,
        ...notificationPaths
    }
};

console.log(
    "Swagger registered endpoints:",
    Object.keys(swaggerSpec.paths)
);

export default swaggerSpec;