
import express from "express";
import { authenticateToken } from "../../middleware/auth.middleware.js";
import {
    imdCurrentWeather,
    imdForecast,
    imdWarnings,
    imdNowcast,
    imdRainfall,
    imdAwsData,
    imdStationMapping,
    syncImdDistrictMapping
} from "./imd.controller.js";

const router = express.Router();

/*router.get("/current", imdCurrentWeather);
router.get("/forecast", imdForecast);
router.get("/warnings", imdWarnings);
router.get("/nowcast", imdNowcast);
router.get("/rainfall", imdRainfall);
router.get("/aws", imdAwsData);
router.get("/stations", authenticateToken, imdStationMapping);*/
router.get(
    "/stations",
    authenticateToken,
    imdStationMapping
);

router.get(
    "/current",
    (req, res, next) => {
        console.log("CURRENT ROUTE HIT");
        next();
    },
    authenticateToken,
    imdCurrentWeather
);

router.get(
    "/forecast",
    authenticateToken,
    imdForecast
);

router.get(
    "/warnings",
    authenticateToken,
    imdWarnings
);

router.get(
    "/nowcast",
    authenticateToken,
    imdNowcast
);

router.get(
    "/rainfall",
    authenticateToken,
    imdRainfall
);

router.get(
    "/aws",
    authenticateToken,
    imdAwsData
);

router.post(
    "/district-mapping/sync",
    syncImdDistrictMapping
);

export default router;
