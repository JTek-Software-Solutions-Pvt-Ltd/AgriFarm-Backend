
import express from "express";
import multer from "multer";

import {
    cropList,
    cropUpdate,saveUserFarmingDetailsController,addFarmController,getUserFarmingDetailsController,
    getFarmListController, updateFarmController,deleteFarmController,updateUserFarmingDetailsController,
    deleteFarmingCropDetailsController
} from "./crop.controller.js";
import { authenticateToken } from "../middleware/auth.middleware.js";
const router = express.Router();

const cropImageUpload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 5 * 1024 * 1024,
        files: 1
    },
    fileFilter: (req, file, cb) => {
        const allowedTypes = [
            "image/jpeg",
            "image/png",
            "image/webp"
        ];

        if (!allowedTypes.includes(file.mimetype)) {
            return cb(
                new Error("Only JPG, PNG and WebP images are allowed.")
            );
        }

        cb(null, true);
    }
});

// GET ALL CROPS
router.get("/cropList", cropList);

// UPDATE CROP
router.put(
    "/updateCrop/:id",
    cropImageUpload.single("crop_image"),
    cropUpdate
);
router.post(
    "/addFarmingCropDetails",
    authenticateToken,
    saveUserFarmingDetailsController
);

router.put(
    "/updateFarmingCropDetails/:farmingDetailsId",
    authenticateToken,
    updateUserFarmingDetailsController
);

router.delete(
    "/deleteFarmingCropDetails/:farmingDetailsId",
    authenticateToken,
    deleteFarmingCropDetailsController
);
router.post(
    "/addFarm",
    authenticateToken,
    addFarmController
);

router.get(
    "/farmingDetails",
    authenticateToken,
    getUserFarmingDetailsController
);

router.get(
    "/farmList",
    authenticateToken,
    getFarmListController
);
// UPDATE FARM
router.put(
    "/updateFarm/:farmId",
    authenticateToken,
    updateFarmController
);

// DELETE FARM (SOFT DELETE)
router.delete(
    "/deleteFarm/:farmId",
    authenticateToken,
    deleteFarmController
);
export default router;
