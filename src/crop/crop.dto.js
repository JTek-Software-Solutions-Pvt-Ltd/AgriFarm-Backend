export const UserFarmingDetailsDTO = {
    type: "object",
    required: ["farm_id", "crop_id"],
    properties: {
        farm_id: {
            type: "integer",
            minimum: 1,
            example: 12,
            description: "Farm ID belonging to the authenticated user"
        },
        crop_id: {
            type: "integer",
            minimum: 1,
            example: 1,
            description: "Crop ID"
        },
        crop_variety: {
            type: "string",
            nullable: true,
            example: "Swarna"
        },
        cultivation_start_date: {
            type: "string",
            format: "date",
            nullable: true,
            example: "2026-12-01"
        },
        expected_harvest_date: {
            type: "string",
            format: "date",
            nullable: true,
            example: "2027-05-21"
        },
        farming_type: {
            type: "string",
            nullable: true,
            example: "Organic"
        },
        irrigation_method: {
            type: "string",
            nullable: true,
            example: "Canal"
        },
        soil_type: {
            type: "string",
            nullable: true,
            example: "Alluvial"
        },
        sowing_method: {
            type: "string",
            nullable: true,
            example: "Direct seeding"
        },
        water_source: {
            type: "string",
            nullable: true,
            example: "Borewell"
        },
        farm_holding: {
            type: "integer",
            minimum: 0,
            nullable: true,
            example: 6,
            description: "Whole-number area allocated to this crop"
        },
        farm_holding_decimal: {
            type: "integer",
            minimum: 0,
            maximum: 99,
            nullable: true,
            example: 50,
            description: "Fractional portion represented as an integer. For example, 50 represents 0.50"
        },
        agriculture_year: {
            type: "string",
            nullable: true,
            pattern: "^\\d{4}-\\d{2}$",
            example: "2026-27",
            description: "Agriculture year in YYYY-YY format"
        },
        season: {
            type: "string",
            nullable: true,
            example: "kharif",
            description: "Season name (e.g. Rabi, Kharif, Summer, Zaid, or any custom season)"
        },
        primary_crop: {
            type: "integer",
            nullable: true,
            enum: [0, 1],
            example: 1,
            description: "1 = Primary crop, 0 = Non-primary crop"
        },
        crop_category: {
            type: "string",
            nullable: true,
            example: "Food Grain"
        }
    }
};

export const UpdateFarmingCropDetailsDTO = {
    type: "object",
    properties: {
        crop_variety: {
            type: "string",
            nullable: true,
            example: "Hybrid"
        },
        cultivation_start_date: {
            type: "string",
            format: "date",
            nullable: true,
            example: "2026-06-15"
        },
        expected_harvest_date: {
            type: "string",
            format: "date",
            nullable: true,
            example: "2026-10-15"
        },
        farming_type: {
            type: "string",
            nullable: true,
            example: "Organic"
        },
        irrigation_method: {
            type: "string",
            nullable: true,
            example: "Drip"
        },
        soil_type: {
            type: "string",
            nullable: true,
            example: "Black Soil"
        },
        sowing_method: {
            type: "string",
            nullable: true,
            example: "Direct Sowing"
        },
        water_source: {
            type: "string",
            nullable: true,
            example: "Borewell"
        },
        farm_holding: {
            type: "integer",
            minimum: 0,
            nullable: true,
            example: 2,
            description: "Whole-number area allocated to this crop"
        },
        farm_holding_decimal: {
            type: "integer",
            minimum: 0,
            maximum: 99,
            nullable: true,
            example: 50,
            description: "Fractional portion represented as an integer. For example, 50 represents 0.50"
        },
        agriculture_year: {
            type: "string",
            nullable: true,
            pattern: "^\\d{4}-\\d{2}$",
            example: "2026-27"
        },
        season: {
            type: "string",
            nullable: true,
            example: "kharif",
            description: "Season name (e.g. Rabi, Kharif, Summer, Zaid, or any custom season)"
        },
        primary_crop: {
            type: "integer",
            nullable: true,
            enum: [0, 1],
            example: 1
        },
        crop_category: {
            type: "string",
            nullable: true,
            example: "Food Grain"
        }
    },
    minProperties: 1
};

export const AddFarmDTO = {
    type: "object",
    required: [
        "farm_name",
        "state_id",
        "district_id",
        "village_id",
        "pincode"
    ],
    properties: {
        farm_name: {
            type: "string",
            minLength: 1,
            maxLength: 150,
            example: "My Paddy Farm",
            description: "Name of the farm"
        },
        farm_holding: {
            type: "integer",
            minimum: 0,
            nullable: true,
            example: 5,
            description: "Whole-number portion of the total farm holding"
        },
        farm_holding_decimal: {
            type: "integer",
            minimum: 0,
            maximum: 99,
            example: 50,
            description: "Fractional portion represented as an integer. For example, 50 represents 0.50"
        },
        farm_holding_unit: {
            type: "string",
            enum: ["Acre", "Guntha"],
            default: "Acre",
            example: "Acre"
        },
        state_id: {
            type: "integer",
            minimum: 1,
            example: 55,
            description: "State ID of the farm"
        },
        district_id: {
            type: "integer",
            minimum: 1,
            example: 460,
            description: "District ID of the farm"
        },
        village_id: {
            type: "integer",
            minimum: 1,
            example: 16121,
            description: "Village ID of the farm"
        },
        pincode: {
            type: "string",
            pattern: "^[1-9][0-9]{5}$",
            minLength: 6,
            maxLength: 6,
            example: "751001",
            description: "Six-digit Indian PIN code of the farm location"
        }
    }
};

export const UpdateFarmDTO = {
    type: "object",
    properties: {
        farm_name: {
            type: "string",
            minLength: 1,
            maxLength: 150,
            example: "My Paddy Farm",
            description: "Updated farm name"
        },
        farm_holding: {
            type: "integer",
            minimum: 0,
            nullable: true,
            example: 5,
            description: "Whole-number portion of the total farm holding"
        },
        farm_holding_decimal: {
            type: "integer",
            minimum: 0,
            maximum: 99,
            nullable: true,
            example: 50,
            description: "Fractional portion represented as an integer. For example, 50 represents 0.50"
        },
        farm_holding_unit: {
            type: "string",
            enum: ["Acre", "Guntha"],
            example: "Acre"
        },
        state_id: {
            type: "integer",
            minimum: 1,
            example: 55
        },
        district_id: {
            type: "integer",
            minimum: 1,
            example: 460
        },
        village_id: {
            type: "integer",
            minimum: 1,
            example: 16121
        },
        pincode: {
            type: "string",
            pattern: "^[1-9][0-9]{5}$",
            minLength: 6,
            maxLength: 6,
            example: "751001",
            description: "Six-digit Indian PIN code of the farm location"
        }
    },
    minProperties: 1
};

export const cropSchemas = {
    Crop: {
        type: "object",
        properties: {
            id: {
                type: "integer",
                example: 1
            },
            name: {
                type: "string",
                example: "Rice"
            }
        }
    },
    UserFarmingDetailsDTO,
    UpdateFarmingCropDetailsDTO,
    AddFarmDTO,
    UpdateFarmDTO
};

export const cropPaths = {
    "/api/crop/cropList": {
        get: {
            tags: ["Crop"],
            summary: "Get all crops",
            responses: {
                200: {
                    description: "Crop list fetched successfully"
                }
            }
        }
    },

   
    "/api/crop/updateCrop/{id}": {
        put: {
            tags: ["Crop"],
            summary: "Update crop details and image",
            description: "Update all crop fields. Image upload is optional.",
            security: [{ bearerAuth: [] }],

            parameters: [
                {
                    name: "id",
                    in: "path",
                    required: true,
                    description: "Crop ID",
                    schema: {
                        type: "integer",
                        example: 1
                    }
                }
            ],

            requestBody: {
                required: true,
                content: {
                    "multipart/form-data": {
                        schema: {
                            type: "object",
                            properties: {
                                name: {
                                    type: "string",
                                    example: "Rice"
                                },
                                scientific_name: {
                                    type: "string",
                                    nullable: true,
                                    example: "Oryza sativa"
                                },
                                slug: {
                                    type: "string",
                                    nullable: true,
                                    example: "rice"
                                },
                                category: {
                                    type: "string",
                                    nullable: true,
                                    example: "Cereal"
                                },
                                season: {
                                    type: "string",
                                    nullable: true,
                                    example: "Kharif"
                                },
                                crop_details: {
                                    type: "string",
                                    nullable: true,
                                    example: "Rice is a major food crop."
                                },
                                min_days_to_harvest: {
                                    type: "integer",
                                    nullable: true,
                                    example: 90
                                },
                                max_days_to_harvest: {
                                    type: "integer",
                                    nullable: true,
                                    example: 150
                                },
                                source_name: {
                                    type: "string",
                                    nullable: true,
                                    example: "API Setu"
                                },
                                external_crop_id: {
                                    type: "string",
                                    nullable: true,
                                    example: "CROP001"
                                },
                                crop_status: {
                                    type: "integer",
                                    format: "int32",
                                    nullable: true,
                                    description: "Smallint status value",
                                    example: 1
                                },
                                updated_by: {
                                    type: "integer",
                                    nullable: true,
                                    example: 1
                                },
                                crop_image: {
                                    type: "string",
                                    format: "binary",
                                    description: "Optional crop image (JPEG, PNG or WEBP)"
                                }
                            }
                        }
                    }
                }
            },

            responses: {
                200: {
                    description: "Crop updated successfully"
                },
                400: {
                    description: "Invalid crop data"
                },
                404: {
                    description: "Crop not found"
                },
                500: {
                    description: "Unable to update crop"
                }
            }
        }
    },

    "/api/crop/addFarmingCropDetails": {
        post: {
            tags: ["Crop"],
            summary: "Save User Farming Details",
            description: "Insert or update farming details for the authenticated user. A user can have multiple crops, but the same crop cannot be repeated.",
            security: [
                {
                    bearerAuth: []
                }
            ],
            requestBody: {
                required: true,
                content: {
                    "application/json": {
                        schema: {
                            $ref: "#/components/schemas/UserFarmingDetailsDTO"
                        }
                    }
                }
            },
            responses: {
                200: {
                    description: "Farming details saved successfully."
                },
                400: {
                    description: "Invalid crop_id or request data."
                },
                401: {
                    description: "Unauthorized user."
                },
                404: {
                    description: "User not found."
                },
                500: {
                    description: "Internal server error."
                }
            }
        }
    },

    "/api/crop/updateFarmingCropDetails/{farmingDetailsId}": {
        put: {
            tags: ["Crop"],
            summary: "Update user farming details",
            description: "Updates supplied fields for an existing farming details record belonging to the authenticated user.",
            security: [{ bearerAuth: [] }],
            parameters: [
                {
                    in: "path",
                    name: "farmingDetailsId",
                    required: true,
                    schema: { type: "integer" },
                    description: "Farming details record ID"
                }
            ],
            requestBody: {
                required: true,
                content: {
                    "application/json": {
                        schema: {
                            $ref: "#/components/schemas/UpdateFarmingCropDetailsDTO"
                        }
                    }
                }
            },
            responses: {
                200: { description: "Farming details updated successfully." },
                400: { description: "Invalid request." },
                401: { description: "Unauthorized." },
                404: { description: "Farming details not found." },
                500: { description: "Internal server error." }
            }
        }
    },

    "/api/crop/deleteFarmingCropDetails/{farmingDetailsId}": {
        delete: {
            tags: ["Crop"],
            summary: "Delete farming crop details",
            description: "Soft deletes farming details belonging to the authenticated user by setting farming_status to 0.",
            security: [{ bearerAuth: [] }],
            parameters: [
                {
                    in: "path",
                    name: "farmingDetailsId",
                    required: true,
                    schema: { type: "integer" },
                    description: "Farming details record ID"
                }
            ],
            responses: {
                200: {
                    description: "Farming details deleted successfully."
                },
                401: {
                    description: "Unauthorized."
                },
                404: {
                    description: "Farming details not found or already deleted."
                },
                500: {
                    description: "Internal server error."
                }
            }
        }
    },

    "/api/crop/farmingDetails": {
        get: {
            tags: ["Crop"],
            summary: "Get User Farming Details",
            description: "Fetch all crop-wise farming details of the authenticated user. User ID is extracted from the JWT token.",
            security: [
                {
                    bearerAuth: []
                }
            ],
            responses: {
                200: {
                    description: "Farming details fetched successfully.",
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                properties: {
                                    success: {
                                        type: "boolean",
                                        example: true
                                    },
                                    message: {
                                        type: "string",
                                        example: "Farming details fetched successfully."
                                    },
                                    data: {
                                        type: "object",
                                        properties: {
                                            farm_holding_unit: {
                                                type: "string",
                                                enum: ["Acre", "Guntha"],
                                                example: "Acre"
                                            },
                                            farming_details: {
                                                type: "array",
                                                items: {
                                                    type: "object",
                                                    properties: {
                                                        farming_details_id: {
                                                            type: "integer",
                                                            example: 1
                                                        },
                                                        crop_id: {
                                                            type: "integer",
                                                            example: 1
                                                        },
                                                        crop_name: {
                                                            type: "string",
                                                            example: "Paddy"
                                                        },
                                                        state_id: {
                                                            type: "integer",
                                                            example: 56
                                                        },
                                                        state: {
                                                            type: "string",
                                                            example: "Andhra Pradesh"
                                                        },
                                                        district_id: {
                                                            type: "integer",
                                                            example: 86
                                                        },
                                                        district: {
                                                            type: "string",
                                                            example: "YSR Kadapa"
                                                        },
                                                        village_id: {
                                                            type: "integer",
                                                            example: 10
                                                        },
                                                        village: {
                                                            type: "string",
                                                            example: "Village Name"
                                                        },
                                                        pincode: {
                                                            type: "string",
                                                            example: "516001"
                                                        },
                                                        farm_holding: {
                                                            type: "number",
                                                            example: 4
                                                        },
                                                        crop_variety: {
                                                            type: "string",
                                                            example: "BPT 5204"
                                                        },
                                                        cultivation_start_date: {
                                                            type: "string",
                                                            format: "date",
                                                            example: "2026-06-01"
                                                        },
                                                        expected_harvest_date: {
                                                            type: "string",
                                                            format: "date",
                                                            example: "2026-11-15"
                                                        },
                                                        farming_type: {
                                                            type: "string",
                                                            example: "Irrigated"
                                                        },
                                                        irrigation_method: {
                                                            type: "string",
                                                            example: "Canal"
                                                        },
                                                        soil_type: {
                                                            type: "string",
                                                            example: "Black Soil"
                                                        },
                                                        sowing_method: {
                                                            type: "string",
                                                            example: "Transplanting"
                                                        },
                                                        water_source: {
                                                            type: "string",
                                                            example: "Canal"
                                                        }
                                                    }
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                },
                401: {
                    description: "Unauthorized user."
                },
                500: {
                    description: "Internal server error."
                }
            }
        }
    },
    "/api/crop/addFarm": {
        post: {
            tags: ["Crop"],
            summary: "Add Farm",
            description: "Create a new farm for the authenticated user.",
            security: [
                {
                    bearerAuth: []
                }
            ],
            requestBody: {
                required: true,
                content: {
                    "application/json": {
                        schema: {
                            $ref: "#/components/schemas/AddFarmDTO"
                        }
                    }
                }
            },
            responses: {
                201: {
                    description: "Farm added successfully."
                },
                400: {
                    description: "Invalid farm name."
                },
                401: {
                    description: "Unauthorized user."
                },
                404: {
                    description: "User not found."
                },
                500: {
                    description: "Internal server error."
                }
            }
        }
    },

    "/api/crop/updateFarm/{farmId}": {
        put: {
            tags: ["Crop"],
            summary: "Update Farm",
            description:
                "Update farm details belonging to the authenticated user.",
            security: [
                {
                    bearerAuth: []
                }
            ],
            parameters: [
                {
                    name: "farmId",
                    in: "path",
                    required: true,
                    schema: {
                        type: "integer",
                        example: 12
                    }
                }
            ],
            requestBody: {
                required: true,
                content: {
                    "application/json": {
                        schema: {
                            $ref: "#/components/schemas/UpdateFarmDTO"
                        }
                    }
                }
            },
            responses: {
                200: {
                    description: "Farm updated successfully."
                },
                400: {
                    description: "Invalid request data."
                },
                401: {
                    description: "Unauthorized user."
                },
                404: {
                    description: "Farm not found or does not belong to this user."
                },
                500: {
                    description: "Internal server error."
                }
            }
        }
    },
   
    "/api/crop/farmList": {
        get: {
            tags: ["Crop"],
            summary: "Get Farm List",
            description: "Fetch all active farms belonging to the authenticated user.",
            security: [
                {
                    bearerAuth: []
                }
            ],
            responses: {
                200: {
                    description: "Farm list fetched successfully.",
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                properties: {
                                    success: {
                                        type: "boolean",
                                        example: true
                                    },
                                    message: {
                                        type: "string",
                                        example: "Farm list fetched successfully."
                                    },
                                    total_records: {
                                        type: "integer",
                                        example: 2
                                    },
                                    data: {
                                        type: "array",
                                        items: {
                                            type: "object",
                                            properties: {
                                                farm_id: {
                                                    type: "integer",
                                                    example: 12
                                                },
                                                user_id: {
                                                    type: "integer",
                                                    example: 3
                                                },
                                                farm_name: {
                                                    type: "string",
                                                    example: "My Paddy Farm"
                                                },
                                                farm_holding: {
                                                    type: "number",
                                                    nullable: true,
                                                    example: 5
                                                },
                                                farm_holding_unit: {
                                                    type: "string",
                                                    enum: ["Acre", "Guntha"],
                                                    example: "Acre"
                                                },
                                                farm_status: {
                                                    type: "integer",
                                                    example: 1
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                },
                401: {
                    description: "Unauthorized user."
                },
                500: {
                    description: "Internal server error."
                }
            }
        }
    },

    "/api/crop/deleteFarm/{farmId}": {
        delete: {
            tags: ["Crop"],
            summary: "Delete Farm",
            description:
                "Soft delete a farm and deactivate all associated farming details. No database records are physically deleted.",
            security: [
                {
                    bearerAuth: []
                }
            ],
            parameters: [
                {
                    name: "farmId",
                    in: "path",
                    required: true,
                    schema: {
                        type: "integer",
                        example: 12
                    }
                }
            ],
            responses: {
                200: {
                    description: "Farm and associated farming details deactivated successfully."
                },
                401: {
                    description: "Unauthorized user."
                },
                404: {
                    description: "Farm not found or already deleted."
                },
                500: {
                    description: "Internal server error."
                }
            }
        }
    }

};