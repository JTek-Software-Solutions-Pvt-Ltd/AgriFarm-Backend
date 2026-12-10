import express from "express";
import multer from "multer";
import {
    register,
    requestOTP,
    verifyOTP,userProfile,updateProfile,saveUserFarmingDetailsController
} from "./auth.controller.js";
import { authenticateToken } from "../middleware/auth.middleware.js";

const profilePhotoUpload = multer({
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

const router = express.Router();

// Module-level endpoint
router.get("/", (req, res) => {
    res.json({
        success: true,
        module: "Authentication",
        status: "Active"
    });
});

// Authentication endpoints
router.post("/register", register);
router.post("/send-otp", requestOTP);
router.post("/verify-otp", verifyOTP);
router.get("/profile/:user_id", userProfile);
//router.put("/updateProfile/:user_id", updateProfile);
router.put(
    "/updateProfile/:user_id",
    authenticateToken,
    profilePhotoUpload.single("photo_url"),
    updateProfile
);
router.post(
    "/farmingDetails",
    authenticateToken,
    saveUserFarmingDetailsController
);
export default router;