import { importCropPricesFromFile } from "./cropPriceImport.service.js";
import { getNearestMandisByCrop } from "./cropPrice.service.js";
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
