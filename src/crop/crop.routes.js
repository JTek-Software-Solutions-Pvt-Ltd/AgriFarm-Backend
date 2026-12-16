
import express from "express";
import multer from "multer";

import {
    cropList,
    cropUpdate,saveUserFarmingDetailsController,addFarmController,getUserFarmingDetailsController,
    addCalendarTaskController, listCalendarTasksController,getFarmListController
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

router.post(
    "/addCalendarTask",
    authenticateToken,
    addCalendarTaskController
);
router.get(
    "/listCalendarTask",
    authenticateToken,
    listCalendarTasksController
);
router.get(
    "/farmList",
    authenticateToken,
    getFarmListController
);
export default router;
