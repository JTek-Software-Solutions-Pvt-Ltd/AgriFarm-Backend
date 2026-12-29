
import {
    processWeatherAlerts
} from "./weatherAlert.service.js";

export const runWeatherAlertController = async (req, res) => {
    try {
        const result = await processWeatherAlerts();

        return res.status(200).json({
            success: true,
            message: "Weather alert processing completed.",
            data: result
        });

    } catch (error) {
        console.error("Weather alert controller error:", error);

        return res.status(error.statusCode || 500).json({
            success: false,
            statusCode: error.statusCode || 500,
            message: error.message ||
                "Unable to process weather alerts."
        });
    }
};
