
import {
    getAllCrops,
    updateCrop,
    saveUserFarmingDetails,addFarm, getUserFarmingDetails,getFarmList,updateFarm,
    deleteFarm, updateUserFarmingDetails,deleteUserFarmingDetails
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

export const updateUserFarmingDetailsController = async (req, res) => {
    try {
        const userId = req.user?.userId;
        const { farmingDetailsId } = req.params;

        const result = await updateUserFarmingDetails(
            userId,
            farmingDetailsId,
            req.body
        );

        return res.status(200).json({
            success: true,
            message: "Farming details updated successfully.",
            data: result
        });
    } catch (error) {
        console.error("Update farming details error:", error);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || "Internal server error."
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

export const deleteFarmingCropDetailsController = async (req, res) => {
    try {
        const userId = req.user?.userId;
        const { farmingDetailsId } = req.params;

        const result = await deleteUserFarmingDetails(
            userId,
            farmingDetailsId
        );

        return res.status(200).json({
            success: true,
            message: "Farming details deleted successfully.",
            data: result
        });
    } catch (error) {
        console.error("Delete farming details error:", error);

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

export const updateFarmController = async (req, res) => {
    try {
        const userId = req.user?.userId;
        const { farmId } = req.params;

        const updatedFarm = await updateFarm(
            userId,
            farmId,
            req.body
        );

        return res.status(200).json({
            success: true,
            message: "Farm updated successfully.",
            data: updatedFarm
        });

    } catch (error) {
        console.error("Update Farm Error:", error);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || "Internal server error."
        });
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

export const deleteFarmController = async (req, res) => {
    try {
        const userId = req.user?.userId;
        const { farmId } = req.params;

        const deletedFarm = await deleteFarm(userId, farmId);

        return res.status(200).json({
            success: true,
            message: "Farm and associated farming details deleted successfully.",
            data: deletedFarm
        });

    } catch (error) {
        console.error("Delete Farm Error:", error);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || "Internal server error."
        });
    }
};
