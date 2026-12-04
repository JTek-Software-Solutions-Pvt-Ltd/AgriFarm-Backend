import {
    getStates,
    getDistricts,
    getVillages
} from "./location.service.js";

// State list
export const stateList = async (req, res) => {
    try {
        const countryId = Number(req.query.country_id);

        if (!Number.isInteger(countryId) || countryId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Valid country_id is required."
            });
        }

        const states = await getStates(countryId);

        return res.status(200).json({
            success: true,
            message: "State list fetched successfully.",
            total: states.length,
            data: states
        });
    } catch (error) {
        console.error("State list error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch state list."
        });
    }
};

// District list
export const districtList = async (req, res) => {
    try {
        const stateId = Number(req.query.state_id);

        if (!Number.isInteger(stateId) || stateId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Valid state_id is required."
            });
        }

        const districts = await getDistricts(stateId);

        return res.status(200).json({
            success: true,
            message: "District list fetched successfully.",
            total: districts.length,
            data: districts
        });
    } catch (error) {
        console.error("District list error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch district list."
        });
    }
};

// Village list
export const villageList = async (req, res) => {
    try {
        const districtId = Number(req.query.district_id);

        if (!Number.isInteger(districtId) || districtId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Valid district_id is required."
            });
        }

        const villages = await getVillages(districtId);

        return res.status(200).json({
            success: true,
            message: "Village list fetched successfully.",
            total: villages.length,
            data: villages
        });
    } catch (error) {
        console.error("Village list error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch village list."
        });
    }
};