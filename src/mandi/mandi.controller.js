import {
    importMandiPricesFromAPI
} from "./mandi.service.js";

export const importHistoricalMandi = async (req, res, next) => {
    try {
        const result = await importMandiPricesFromAPI({
            type: "historical",
            importedBy: req.user?.id || null
        });

        res.status(200).json({
            success: true,
            data: result
        });
    } catch (error) {
        next(error);
    }
};

export const importDailyMandi = async (req, res, next) => {
    try {
        const result = await importMandiPricesFromAPI({
            type: "daily",
            importedBy: req.user?.id || null
        });

        res.status(200).json({
            success: true,
            data: result
        });
    } catch (error) {
        next(error);
    }
};