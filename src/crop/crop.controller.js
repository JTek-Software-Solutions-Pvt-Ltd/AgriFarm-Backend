
import {
    getAllCrops,
    updateCrop,
    saveUserFarmingDetails,addFarm, getUserFarmingDetails,addCalendarTask,
    listCalendarTasks,getFarmList
} from "./crop.service.js";

import {
    uploadCropImageToBlob
} from "../utils/azureBlob.service.js";

// GET ALL CROPS
export const cropList = async (_req, res) => {
    try {
        const crops = await getAllCrops();

        return res.status(200).json({
            success: true,
            message: "Crop list fetched successfully.",
            total: crops.length,
            data: crops
        });

    } catch (error) {
        console.error("Crop list error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch crop list."
        });
    }
};

// UPDATE CROP
export const cropUpdate = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!/^[1-9]\d*$/.test(id)) {
            return res.status(400).json({
                success: false,
                message: "Valid crop ID is required."
            });
        }

        const cropData = { ...req.body };

        // Convert numeric multipart fields
        const numericFields = [
            "min_days_to_harvest",
            "max_days_to_harvest",
            "crop_status",
            "updated_by"
        ];

        for (const field of numericFields) {
            if (cropData[field] !== undefined) {

                if (cropData[field] === "") {
                    return res.status(400).json({
                        success: false,
                        message: `${field} cannot be empty.`
                    });
                }

                const numberValue = Number(cropData[field]);

                if (!Number.isInteger(numberValue)) {
                    return res.status(400).json({
                        success: false,
                        message: `${field} must be an integer.`
                    });
                }

                if (
                    field === "crop_status" &&
                    (numberValue < -32768 || numberValue > 32767)
                ) {
                    return res.status(400).json({
                        success: false,
                        message: "crop_status must be within SMALLINT range."
                    });
                }

                cropData[field] = numberValue;
            }
        }

        // Validate required name when supplied
        if (
            cropData.name !== undefined &&
            !String(cropData.name).trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Crop name cannot be empty."
            });
        }

        // Upload crop image if supplied
        if (req.file) {
            const uploadedImage =
                await uploadCropImageToBlob(req.file);

            cropData.crop_image = uploadedImage.blobName;
        }

        const updatedCrop = await updateCrop(
            Number(id),
            cropData
        );

        return res.status(200).json({
            success: true,
            message: "Crop updated successfully.",
            data: updatedCrop
        });

    } catch (error) {
        next(error);
    }
};

export const saveUserFarmingDetailsController = async (req, res) => {
    try {
        const userId = req.user?.userId;

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized user."
            });
        }

        const farmingDetails = await saveUserFarmingDetails(
            userId,
            req.body
        );

        return res.status(200).json({
            success: true,
            message: "Farming details saved successfully.",
            data: farmingDetails
        });

    } catch (error) {
        console.error("Save farming details error:", error);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || "Internal server error."
        });
    }
};

export const addFarmController = async (req, res) => {
    try {
        const userId = req.user?.userId;

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized user."
            });
        }

        const result = await addFarm(userId, req.body);

        return res.status(201).json({
            success: true,
            message: "Farm added successfully.",
            data: result
        });

    } catch (error) {
        console.error("Add Farm Error:", error);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || "Unable to add farm."
        });
    }
};

export const getUserFarmingDetailsController = async (req, res, next) => {
    try {
        const userId = req.user?.userId;

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized user."
            });
        }

        const data = await getUserFarmingDetails(userId);

        return res.status(200).json({
            success: true,
            message: "Farming details fetched successfully.",
            data
        });

    } catch (error) {
        next(error);
    }
};

export const addCalendarTaskController = async (req, res, next) => {
    try {
        const userId = req.user?.userId;

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized user."
            });
        }

        const result = await addCalendarTask(userId, req.body);

        return res.status(201).json({
            success: true,
            message: "Calendar task added successfully.",
            data: result
        });

    } catch (error) {
        next(error);
    }
};

export const listCalendarTasksController = async (req, res, next) => {
    try {
        const userId = req.user?.userId;

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized user."
            });
        }

        const {
            farmId,
            cropId,
            priority,
            fromDate,
            toDate
        } = req.query;

        const validId = (value) =>
            value === undefined ||
            (/^\d+$/.test(value) && Number(value) > 0);

        if (!validId(farmId) || !validId(cropId)) {
            return res.status(400).json({
                success: false,
                message: "farmId and cropId must be positive integers."
            });
        }

        if (priority && !["low", "normal", "high"].includes(priority)) {
            return res.status(400).json({
                success: false,
                message: "Priority must be low, normal, or high."
            });
        }

        const validDate = (value) => {
            if (!value) return true;
            if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

            const date = new Date(`${value}T00:00:00Z`);
            return !Number.isNaN(date.getTime()) &&
                date.toISOString().slice(0, 10) === value;
        };

        if (!validDate(fromDate) || !validDate(toDate)) {
            return res.status(400).json({
                success: false,
                message: "Dates must be valid and use YYYY-MM-DD format."
            });
        }

        if (fromDate && toDate && fromDate > toDate) {
            return res.status(400).json({
                success: false,
                message: "fromDate cannot be later than toDate."
            });
        }

        const data = await listCalendarTasks(userId, {
            farmId,
            cropId,
            priority,
            fromDate,
            toDate
        });

        return res.status(200).json({
            success: true,
            message: "Calendar tasks fetched successfully.",
            total_records: data.length,
            data
        });

    } catch (error) {
        next(error);
    }
};

export const getFarmListController = async (req, res, next) => {
    try {
        const userId = req.user?.userId;

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized user."
            });
        }

        const data = await getFarmList(userId);

        return res.status(200).json({
            success: true,
            message: "Farm list fetched successfully.",
            total_records: data.length,
            data
        });

    } catch (error) {
        next(error);
    }
};