import { importCropPricesFromFile,importCropPricesFromNewFormat } from "./cropPriceImport.service.js";
import { getNearestMandisByCrop,compareCropPrices } from "./cropPrice.service.js";
export const importCropPrices = async (req, res, next) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: 'Please upload a file using the "file" field.'
            });
        }

        const result = await importCropPricesFromFile({
            buffer: req.file.buffer,
            originalname: req.file.originalname,
            // If your auth middleware populates req.user.userId, this is captured.
            importedBy: req.user?.userId ?? null
        });

        return res.status(200).json({
            success: true,
            message: result.failedRecords > 0
                ? "Import completed with some failed rows."
                : "Crop prices imported successfully.",
            data: result
        });

    } catch (error) {
        next(error);
    }
};


export const getNearestMandis = async (req, res, next) => {
    try {
        const { userId, cropId, stateId, districtId } = req.query;

        if (!userId || !cropId) {
            return res.status(400).json({
                success: false,
                message: "userId and cropId are required."
            });
        }

        const numericFields = {
            userId,
            cropId,
            stateId,
            districtId
        };

        for (const [field, value] of Object.entries(numericFields)) {
            if (
                value !== undefined &&
                (!/^\d+$/.test(String(value)) ||
                    Number(value) <= 0)
            ) {
                return res.status(400).json({
                    success: false,
                    message: `${field} must be a positive integer.`
                });
            }
        }

        const result = await getNearestMandisByCrop({
            userId: Number(userId),
            cropId: Number(cropId),
            stateId: stateId ? Number(stateId) : null,
            districtId: districtId ? Number(districtId) : null
        });

        return res.status(200).json({
            success: true,
            ...result
        });

    } catch (error) {
        next(error);
    }
};



export const cropPriceComparison = async (req, res) => {
    try {
        const {
            crop_id,
            days,
            state_id,
            district_id
        } = req.body;

        const cropId = Number(crop_id);
        const numberOfDays = Number(days ?? 2);

        const stateId = state_id == null || state_id === ""
            ? null
            : Number(state_id);

        const districtId = district_id == null || district_id === ""
            ? null
            : Number(district_id);

        if (!Number.isInteger(cropId) || cropId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Valid crop_id is required."
            });
        }

        if (
            !Number.isInteger(numberOfDays) ||
            numberOfDays < 1 ||
            numberOfDays > 90
        ) {
            return res.status(400).json({
                success: false,
                message: "days must be between 1 and 90."
            });
        }

        if (
            stateId !== null &&
            (!Number.isInteger(stateId) || stateId <= 0)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid state_id."
            });
        }

        if (
            districtId !== null &&
            (!Number.isInteger(districtId) || districtId <= 0)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid district_id."
            });
        }

        const data = await compareCropPrices({
            cropId,
            days: numberOfDays,
            stateId,
            districtId
        });

        return res.status(200).json({
            success: true,
            message: "Mandi-wise crop price comparison retrieved successfully.",
            filters: {
                crop_id: cropId,
                days: numberOfDays,
                state_id: stateId,
                district_id: districtId
            },
            total_mandis: data.length,
            data
        });

    } catch (error) {
        console.error("Crop price comparison error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve crop price comparison."
        });
    }
};

export const importCropPricesNewFormat = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "Please upload a CSV file."
            });
        }

        const result = await importCropPricesFromNewFormat({
            buffer: req.file.buffer,
            originalname: req.file.originalname,
            importedBy: req.user?.userId || null
        });

        return res.status(200).json({
            success: true,
            message: "Crop prices imported successfully.",
            data: result
        });

    } catch (error) {
        console.error("New format crop price import failed:", error);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || "Crop price import failed."
        });
    }
};