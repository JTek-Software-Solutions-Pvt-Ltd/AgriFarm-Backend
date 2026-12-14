export const RegisterDTO = {
    type: "object",
    required: ["mobile"],
    properties: {
        mobile: {
            type: "string",
            example: "+919876543210"
        },
        email: {
            type: "string",
            format: "email",
            nullable: true,
            example: "user@gmail.com"
        },
        full_name: {
            type: "string",
            example: "Ramesh Kumar"
        },
        crop_id: {
            type: "integer",
            nullable: true,
            example: 1
        },
        country_id: {
            type: "integer",
            default: "1",
            example: "1"
        },
        district_id: {
            type: "integer",
            example: "1"
        },
        state_id: {
            type: "integer",
            example: "1"
        },
        pincode: {
            type: "string",
            example: "500081"
        },
        village_id: {
            type: "integer",
            example: "1"
        },
        latitude: {
            type: "number",
            nullable: true,
            minimum: -90,
            maximum: 90,
            example: 17.385
        },
        longitude: {
            type: "number",
            nullable: true,
            minimum: -180,
            maximum: 180,
            example: 78.4867
        }
    }
};
export const UserProfileResponse = {
    type: "object",
    properties: {
        success: {
            type: "boolean",
            example: true
        },
        message: {
            type: "string",
            example: "User profile fetched successfully."
        },
        data: {
            type: "object",
            properties: {
                user_id: {
                    type: "integer",
                    example: 8
                },
                full_name: {
                    type: "string",
                    example: "Ramesh Kumar",
                    nullable: true
                },
                photo_url: {
                    type: "string",
                    example: "https://example.com/profile/user8.jpg",
                    nullable: true
                },
                email: {
                    type: "string",
                    example: "ramesh@gmail.com",
                    nullable: true
                },
                phone: {
                    type: "string",
                    example: "+919876543210"
                },
                crop_id: {
                    type: "integer",
                    example: 1,
                    nullable: true
                },
                primary_crop: {
                    type: "string",
                    example: "Rice",
                    nullable: true
                },
                country_id: {
                    type: "string",
                    example: "India"
                },
                country: {
                    type: "integer",
                    example: "1"
                },
                state: {
                    type: "string",
                    example: "Telangana",
                    nullable: true
                },
                
                district: {
                    type: "string",
                    example: "Hyderabad",
                    nullable: true
                },
                pincode: {
                    type: "string",
                    example: "500081",
                    nullable: true
                },
                latitude: {
                    type: "number",
                    nullable: true,
                    minimum: -90,
                    maximum: 90,
                    example: 17.385
                },
                longitude: {
                    type: "number",
                    nullable: true,
                    minimum: -180,
                    maximum: 180,
                    example: 78.4867
                }
            }
        }
    }
};



export const UpdateProfileDTO = {
    type: "object",
    properties: {
        full_name: {
            type: "string",
            example: "Ramesh Kumar"
        },
        photo: {
            type: "string",
            format: "binary",
            description: "Upload profile photo (JPG, PNG or WebP). Maximum 5 MB."
        },
        email: {
            type: "string",
            format: "email",
            example: "ramesh@gmail.com"
        },
        mobile: {
            type: "string",
            example: "+919876543210"
        },
        crop_id: {
            type: "integer",
            example: 124
        },
        country_id: {
            type: "integer",
            example: "1"
        },
        state_id: {
            type: "integer",
            example: 55
        },
        district_id: {
            type: "integer",
            example: 75
        },
        village_id: {
            type: "integer",
            example: 1
        },
        pincode: {
            type: "string",
            example: "500081"
        },
        latitude: {
            type: "number",
            nullable: true,
            minimum: -90,
            maximum: 90,
            example: 17.385
        },
        longitude: {
            type: "number",
            nullable: true,
            minimum: -180,
            maximum: 180,
            example: 78.4867
        },
        farm_holding: {
            type: "number",
            nullable: true,
            example: 6.5
        },
        state_code: {
            type: "integer",
            example: 36,
            description: "State LGD code. Resolved to internal state_id."
        },
        district_code: {
            type: "integer",
            example: 75,
            description: "District LGD code. Resolved to internal district_id."
        },

        // Farming details (user_farming_details table)
        crop_variety: {
            type: "string",
            example: "dfiiff"
        },
        cultivation_start_date: {
            type: "string",
            format: "date",
            example: "2026-12-01"
        },
        expected_harvest_date: {
            type: "string",
            format: "date",
            example: "2027-05-21"
        },
        farming_type: {
            type: "string",
            example: "Organic"
        },
        irrigation_method: {
            type: "string",
            example: "Canal"
        },
        soil_type: {
            type: "string",
            example: "Alluvial"
        },
        sowing_method: {
            type: "string",
            example: "Direct seeding"
        },
        water_source: {
            type: "string",
            example: "Borewell"
        }
    },
    minProperties: 1
};



export const SendOTPDTO = {
    type: "object",
    required: ["mobile"],
    properties: {
        mobile: {
            type: "string",
            example: "9876543210"
        },
        email: {
            type: "string",
            format: "email",
            example: "user@gmail.com",
            description: "Optional email address used when creating a new user."
        }
    }
};

export const VerifyOTPDTO = {
    type: "object",
    required: ["mobile", "otp"],
    properties: {
        mobile: {
            type: "string",
            example: "9876543210"
        },
        otp: {
            type: "string",
            example: "123456"
        }
    }
};

export const AuthResponseDTO = {
    type: "object",
    properties: {
        success: { type: "boolean", example: true },
        message: { type: "string", example: "OTP verified successfully" },
        token: { type: "string", example: "JWT_TOKEN" }
    }
};


export const UserFarmingDetailsDTO = {
    type: "object",
    required: ["crop_id"],
    properties: {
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


export const authSchemas = {
    RegisterDTO,
    SendOTPDTO,
    VerifyOTPDTO,
    AuthResponseDTO,
    UserProfileResponse,
    UpdateProfileDTO,
    UserFarmingDetailsDTO
};

// API DOCUMENTATION

export const authPaths = {

    "/api/auth": {
        get: {
            tags: ["Authentication"],
            summary: "Check authentication module status",
            responses: {
                200: {
                    description: "Authentication module active"
                }
            }
        }
    },

    "/api/auth/register": {
        post: {
            tags: ["Authentication"],
            summary: "Register user",
            requestBody: {
                required: true,
                content: {
                    "application/json": {
                        schema: {
                            $ref: "#/components/schemas/RegisterDTO"
                        }
                    }
                }
            },
            responses: {
                201: {
                    description: "User registered successfully"
                },
                400: {
                    description: "Invalid request"
                }
            }
        }
    },

    "/api/auth/send-otp": {
        post: {
            tags: ["Authentication"],
            summary: "Send login OTP",
            requestBody: {
                required: true,
                content: {
                    "application/json": {
                        schema: {
                            $ref: "#/components/schemas/SendOTPDTO"
                        }
                    }
                }
            },
            responses: {
                200: {
                    description: "OTP request processed"
                }
            }
        }
    },

    "/api/auth/verify-otp": {
        post: {
            tags: ["Authentication"],
            summary: "Verify login OTP",
            requestBody: {
                required: true,
                content: {
                    "application/json": {
                        schema: {
                            $ref: "#/components/schemas/VerifyOTPDTO"
                        }
                    }
                }
            },
            responses: {
                200: {
                    description: "OTP verification result",
                    content: {
                        "application/json": {
                            schema: {
                                $ref: "#/components/schemas/AuthResponseDTO"
                            }
                        }
                    }
                }
            }
        }
    },

     "/api/auth/profile/{user_id}": {
        get: {
            tags: ["Authentication"],
            summary: "Get User Profile",
            description: "Fetch user profile details using user ID.",
            parameters: [
                {
                    name: "user_id",
                    in: "path",
                    required: true,
                    schema: {
                        type: "integer",
                        example: 8
                    }
                }
            ],
            responses: {
                200: {
                    description: "User profile fetched successfully",
                    content: {
                        "application/json": {
                            schema: {
                                $ref: "#/components/schemas/UserProfileResponse"
                            }
                        }
                    }
                },
                400: { description: "Invalid user ID" },
                404: { description: "User not found" },
                500: { description: "Internal server error" }
            }
        }
    },
     "/api/auth/updateProfile/{user_id}": {
        put: {
            tags: ["Authentication"],
            summary: "Update User Profile",
            description: "Update user profile details using user ID.",
            parameters: [
                {
                    name: "user_id",
                    in: "path",
                    required: true,
                    schema: {
                        type: "integer",
                        example: 8
                    }
                }
            ],
           requestBody: {
                required: true,
                content: {
                    "multipart/form-data": {
                        schema: {
                            $ref: "#/components/schemas/UpdateProfileDTO"
                        }
                    }
                }
            },
            
            responses: {
                200: {
                    description: "User profile updated successfully"
                },
                400: {
                    description: "Invalid request"
                },
                404: {
                    description: "User not found"
                },
                500: {
                    description: "Internal server error"
                }
            }
        }
    },

    "/api/auth/farmingDetails": {
        post: {
            tags: ["Authentication"],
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
    }
};
