
import cron from "node-cron";

import {
    processWeatherAlerts
} from "./weatherAlert.service.js";

export const startWeatherAlertCron = () => {

    cron.schedule("*/30 * * * *", async () => {
        console.log("Weather alert cron started.");

        try {
            const result = await processWeatherAlerts();

            console.log("Weather alert cron completed:", result);

        } catch (error) {
            console.error(
                "Weather alert cron failed:",
                error.message
            );
        }
    }, {
        timezone: "Asia/Kolkata"
    });

    console.log("Weather alert cron scheduled.");
};
