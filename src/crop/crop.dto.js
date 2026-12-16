export const UserFarmingDetailsDTO = {
    type: "object",
    required: ["crop_id"],
    properties: {
         farm_id: {
            type: "integer",
            example: 12,
            description: "Farm ID belonging to the authenticated user"
        },
        crop_id: {
            type: "integer",
            example: 1,
            description: "Crop ID"
        },

        // Crop-wise location
        state_id: {
            type: "integer",
            nullable: true,
            example: 54,
            description: "State ID where this crop is cultivated"
        },
        district_id: {
            type: "integer",
            nullable: true,
            example: 133,
            description: "District ID where this crop is cultivated"
        },
        village_id: {
            type: "integer",
            nullable: true,
            example: 1001,
            description: "Village ID where this crop is cultivated"
        },
        pincode: {
            type: "string",
            nullable: true,
            example: "751001",
            description: "Pincode of the crop cultivation location"
        },

        // Crop-wise farming information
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
            type: "number",
            format: "float",
            nullable: true,
            example: 6.5
        }
    }
};
export const AddFarmDTO = {
    type: "object",
    required: ["farm_name"],
    properties: {
        farm_name: {
            type: "string",
            maxLength: 150,
            example: "My Paddy Farm",
            description: "Name of the farm"
        },
        farm_holding: {
            type: "number",
            nullable: true,
            example: 5,
            description: "Total land holding of this farm."
        },
        farm_holding_unit: {
            type: "string",
            enum: ["Acre", "Guntha"],
            default: "Acre",
            example: "Acre",
            description: "Measurement unit for farm holding."
        }
    }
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
    AddFarmDTO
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
    "/api/crop/addCalendarTask": {
        post: {
            tags: ["Crop"],
            summary: "Add Calendar Task",
            description: "Create a calendar task for a farm belonging to the authenticated user. User ID is extracted from JWT.",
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
                            type: "object",
                            required: [
                                "farmId",
                                "cropId",
                                "title",
                                "category",
                                "due_date"
                            ],
                            properties: {
                                farmId: {
                                    type: "integer",
                                    example: 12
                                },
                                cropId: {
                                    type: "integer",
                                    example: 21
                                },
                                title: {
                                    type: "string",
                                    example: "Check flower drop"
                                },
                                category: {
                                    type: "string",
                                    example: "monitoring"
                                },
                                priority: {
                                    type: "string",
                                    enum: ["low", "normal", "high"],
                                    default: "normal",
                                    example: "normal"
                                },
                                due_date: {
                                    type: "string",
                                    format: "date",
                                    example: "2026-12-21"
                                },
                                due_time: {
                                    type: "string",
                                    example: "09:00"
                                },
                                reminder_date: {
                                    type: "string",
                                    format: "date",
                                    example: "2026-12-21"
                                }
                            }
                        }
                    }
                }
            },
            responses: {
                201: {
                    description: "Calendar task added successfully."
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

    "/api/crop/listCalendarTask": {
        get: {
            tags: ["Crop"],
            summary: "List Calendar Tasks",
            description: "Fetch calendar tasks belonging to the authenticated user. Supports optional filters.",
            security: [
                {
                    bearerAuth: []
                }
            ],
            parameters: [
                {
                    name: "farmId",
                    in: "query",
                    required: false,
                    schema: {
                        type: "integer",
                        example: 12
                    }
                },
                {
                    name: "cropId",
                    in: "query",
                    required: false,
                    schema: {
                        type: "integer",
                        example: 21
                    }
                },
                {
                    name: "priority",
                    in: "query",
                    required: false,
                    schema: {
                        type: "string",
                        enum: ["low", "normal", "high"]
                    }
                },
                {
                    name: "fromDate",
                    in: "query",
                    required: false,
                    schema: {
                        type: "string",
                        format: "date",
                        example: "2026-12-01"
                    }
                },
                {
                    name: "toDate",
                    in: "query",
                    required: false,
                    schema: {
                        type: "string",
                        format: "date",
                        example: "2026-12-31"
                    }
                }
            ],
            responses: {
                200: {
                    description: "Calendar tasks fetched successfully."
                },
                400: {
                    description: "Invalid filter parameters."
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
    }



};