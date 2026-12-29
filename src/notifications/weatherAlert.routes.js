
import express from "express";

import {
    runWeatherAlertController
} from "./weatherAlert.controller.js";

const router = express.Router();

// Protect this endpoint with an admin/authorized-role check.
// Do not allow every normal farmer to trigger IMD polling.
router.post(
    "/process",
    (req, res, next) => {
        console.log("WEATHER ALERT ROUTE REACHED");
        next();
    },
    runWeatherAlertController
);

export default router;
