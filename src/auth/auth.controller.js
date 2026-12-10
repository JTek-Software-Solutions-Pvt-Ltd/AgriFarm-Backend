import {
    registerUser,
    sendLoginOTP,
    verifyLoginOTP,
    getUserProfile,
    updateUserProfile,
    saveUserFarmingDetails
} from "./auth.service.js";

import {
    uploadProfilePhotoToBlob,generateProfilePhotoReadUrl
} from "../utils/azureBlob.service.js";



export const register = async (req, res) => {
    try {
        const {
            mobile,
            email,
            full_name,
            crop_id,
            country_id,
            state_id,
            district_id,
            village_id,
            pincode,
            latitude,
            longitude
        } = req.body;

        if (!mobile || !mobile.trim()) {
            return res.status(400).json({
                success: false,
                message: "Mobile number is required."
            });
        }

        if (!/^\+[1-9]\d{7,14}$/.test(mobile.trim())) {
            return res.status(400).json({
                success: false,
                message: "Enter mobile number in international format, e.g. +919876543210."
            });
        }

        if (
            email &&
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
        ) {
            return res.status(400).json({
                success: false,
                message: "Enter a valid email address."
            });
        }

        // Validate location IDs when supplied
        for (const [field, value] of Object.entries({
            state_id,
            district_id,
            village_id
        })) {
            if (
                value !== undefined &&
                value !== null &&
                (!Number.isInteger(Number(value)) || Number(value) <= 0)
            ) {
                return res.status(400).json({
                    success: false,
                    message: `Invalid ${field}. Must be a positive integer.`
                });
            }
        }

        if (
            latitude !== undefined &&
            (!Number.isFinite(Number(latitude)) ||
                Number(latitude) < -90 ||
                Number(latitude) > 90)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid latitude. Must be between -90 and 90."
            });
        }

        if (
            longitude !== undefined &&
            (!Number.isFinite(Number(longitude)) ||
                Number(longitude) < -180 ||
                Number(longitude) > 180)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid longitude. Must be between -180 and 180."
            });
        }

        const result = await registerUser({
            ...req.body,
            mobile: mobile.trim(),
            state_id: state_id == null ? null : Number(state_id),
            district_id: district_id == null ? null : Number(district_id),
            village_id:
                village_id == null || village_id === ""
                    ? null
                    : Number(village_id)
                    });

        if (result.alreadyRegistered) {
            return res.status(409).json({
                success: false,
                alreadyRegistered: true,
                message: "User already exists.",
                data: result.user
            });
        }

        return res.status(201).json({
            success: true,
            alreadyRegistered: false,
            pendingVerification: true,
            message: "Registration initiated. Please verify your OTP.",
            data: result.user
        });

    } catch (error) {
        if (error.code === "23505") {
            return res.status(409).json({
                success: false,
                alreadyRegistered: true,
                message: "User already exists."
            });
        }

        if (error.code === "23503") {
            return res.status(400).json({
                success: false,
                message: "Invalid crop, state, district, or village ID."
            });
        }

        console.error("Register error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to register user."
        });
    }
};

export const requestOTP = async (req, res, next) => {
    try {
        const { mobile, email } = req.body;

        if (!mobile || !mobile.trim()) {
            return res.status(400).json({
                success: false,
                message: "Mobile number is required."
            });
        }

        const result = await sendLoginOTP({
            mobile,
            email
        });

        return res.status(200).json({
            success: true,
            message: "OTP sent successfully.",
            data: {
                mobile: result.mobile,
                email: result.email
            }
        });

    } catch (error) {
        next(error);
    }
};

export const verifyOTP = async (req, res) => {
    try {
        const { mobile, otp } = req.body;

        if (
            !mobile ||
            !/^\+[1-9]\d{7,14}$/.test(mobile.trim()) ||
            !otp ||
            !/^\d{6}$/.test(String(otp))
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid mobile number and six-digit OTP are required."
            });
        }

        const result = await verifyLoginOTP({
            mobile,
            otp: String(otp)
        });

        return res.status(200).json({
            success: true,
            message: "Login successful.",
            data: result
        });

    } catch (error) {
        console.error("OTP verification error:", error.message);

        return res.status(401).json({
            success: false,
            message: error.message || "OTP verification failed."
        });
    }
};

export const userProfile = async (req, res, next) => {
    try {
        const { user_id } = req.params;

        if (!/^[1-9]\d*$/.test(user_id)) {
            return res.status(400).json({
                success: false,
                message: "Valid user ID is required."
            });
        }

        const profile = await getUserProfile(Number(user_id));

        // Generate temporary read-only SAS URL for profile photo
        if (profile.photo_url) {
            profile.photo_url = generateProfilePhotoReadUrl(
                profile.photo_url
            );
        }

        return res.status(200).json({
            success: true,
            message: "User profile fetched successfully.",
            data: profile
        });

    } catch (error) {
        next(error);
    }
};



export const updateProfile = async (req, res, next) => {
    console.log('controller');
    try {
        const { user_id } = req.params;

        if (!/^[1-9]\d*$/.test(user_id)) {
            return res.status(400).json({
                success: false,
                message: "Valid user ID is required."
            });
        }

        // A logged-in user should only update their own profile.
       /* if (Number(req.user.userId) !== Number(user_id)) {
            return res.status(403).json({
                success: false,
                message: "You cannot update another user's profile."
            });
        }*/

        const profileData = { ...req.body };
//console.log(req);
        // If a new image was selected, upload it to Azure.
        if (req.file) {
            const uploadedPhoto =
                await uploadProfilePhotoToBlob(req.file);

            // Save the Azure Blob URL in PostgreSQL.
            profileData.photo_url = uploadedPhoto.blobName;
        }

        const updatedProfile = await updateUserProfile(
            Number(user_id),
            profileData
        );

        return res.status(200).json({
            success: true,
            message: req.file
                ? "Profile and photo updated successfully."
                : "User profile updated successfully.",
            data: updatedProfile
        });

    } catch (error) {
        next(error);
    }
};

export const saveUserFarmingDetailsController = async (req, res) => {
    try {
        // Assumes authenticateToken sets req.user.id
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
