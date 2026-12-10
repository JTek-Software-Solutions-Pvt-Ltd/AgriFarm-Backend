// Location schemas
export const locationSchemas = {

    State: {
        type: "object",
        properties: {
            id: {
                type: "integer",
                example: 36
            },
            country_id: {
                type: "integer",
                example: 1
            },
            name: {
                type: "string",
                example: "Telangana"
            },
            code: {
                type: "string",
                example: "TS"
            }
        }
    },

    District: {
        type: "object",
        properties: {
            id: {
                type: "integer",
                example: 520
            },
            state_id: {
                type: "integer",
                example: 36
            },
            name: {
                type: "string",
                example: "Hyderabad"
            }
        }
    },

    Village: {
        type: "object",
        properties: {
            id: {
                type: "integer",
                example: 1200
            },
            district_id: {
                type: "integer",
                example: 520
            },
            name: {
                type: "string",
                example: "Madhapur"
            }
        }
    },
    UploadVillageResponse: {
        type: "object",
        properties: {
            success: {
                type: "boolean",
                example: true
            },
            message: {
                type: "string",
                example: "Village data uploaded successfully."
            },
            data: {
                type: "object",
                properties: {
                    state_id: {
                        type: "integer",
                        example: 80
                    },
                    state_lgd_code: {
                        type: "integer",
                        example: 35
                    },
                    state_name: {
                        type: "string",
                        example: "Andaman and Nicobar Islands"
                    },
                    total_records: {
                        type: "integer",
                        example: 559
                    },
                    processed_records: {
                        type: "integer",
                        example: 559
                    }
                }
            }
        }
    }
};


// Location API paths
export const locationPaths = {

    // State list
    "/api/location/stateList": {
        get: {
            tags: ["Location"],
            summary: "Get state list",
            description: "Get states based on country ID.",
            operationId: "getStateList",

            parameters: [
                {
                    name: "country_id",
                    in: "query",
                    required: true,
                    schema: {
                        type: "integer"
                    },
                    example: 1
                }
            ],

            responses: {
                200: {
                    description: "State list fetched successfully.",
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
                                        example: "State list fetched successfully."
                                    },
                                    total: {
                                        type: "integer",
                                        example: 2
                                    },
                                    data: {
                                        type: "array",
                                        items: {
                                            $ref: "#/components/schemas/State"
                                        }
                                    }
                                }
                            }
                        }
                    }
                },
                400: {
                    description: "Valid country_id is required."
                },
                500: {
                    description: "Internal server error."
                }
            }
        }
    },

    // District list
    "/api/location/districtList": {
        get: {
            tags: ["Location"],
            summary: "Get district list",
            description:
                "Fetch districts using either internal state_id or official state_lgd_code.",
            parameters: [
                {
                    in: "query",
                    name: "state_id",
                    required: false,
                    schema: {
                        type: "integer"
                    },
                    description: "Internal state ID"
                },
                {
                    in: "query",
                    name: "state_lgd_code",
                    required: false,
                    schema: {
                        type: "integer"
                    },
                    description: "Official LGD state code"
                }
            ],
            responses: {
                200: {
                    description: "District list fetched successfully."
                },
                400: {
                    description: "Provide either state_id or state_lgd_code."
                },
                500: {
                    description: "Unable to fetch district list."
                }
            }
        }
    },

    // Village list
    
    "/api/location/villageList": {
        get: {
            tags: ["Location"],
            summary: "Get village list",
            description: "Get villages based on state_id, district_id and/or pincode. At least one parameter is required. Multiple parameters can be combined.",
            operationId: "getVillageList",

            parameters: [
                {
                    name: "state_id",
                    in: "query",
                    required: false,
                    schema: {
                        type: "integer",
                        example: 54
                    },
                    description: "Internal state ID"
                },
                {
                    name: "district_id",
                    in: "query",
                    required: false,
                    schema: {
                        type: "integer",
                        example: 520
                    },
                    description: "Internal district ID"
                },
                {
                    name: "pincode",
                    in: "query",
                    required: false,
                    schema: {
                        type: "string",
                        pattern: "^[1-9][0-9]{5}$",
                        example: "751001"
                    },
                    description: "Six-digit India Post PIN code"
                }
            ],

            responses: {
                200: {
                    description: "Village list fetched successfully.",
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
                                        example: "Village list fetched successfully."
                                    },
                                    total: {
                                        type: "integer",
                                        example: 2
                                    },
                                    data: {
                                        type: "array",
                                        items: {
                                            $ref: "#/components/schemas/Village"
                                        }
                                    }
                                }
                            }
                        }
                    }
                },
                400: {
                    description: "At least one valid filter parameter is required."
                },
                500: {
                    description: "Internal server error."
                }
            }
        }
    },

    // Upload village data state-wise
    "/api/location/upload": {
        post: {
            tags: ["Location"],
            summary: "Upload village data state-wise",
            description:
                "Upload a state-wise LGD village CSV file. Village records are mapped to the state and district using their official LGD codes. Existing villages are updated using village LGD codes.",
            operationId: "uploadVillageData",

            requestBody: {
                required: true,
                content: {
                    "multipart/form-data": {
                        schema: {
                            type: "object",
                            required: ["file"],
                            properties: {
                                file: {
                                    type: "string",
                                    format: "binary",
                                    description: "State-wise village CSV file"
                                }
                            }
                        }
                    }
                }
            },

            responses: {
                200: {
                    description: "Village data uploaded successfully.",
                    content: {
                        "application/json": {
                            schema: {
                                $ref: "#/components/schemas/UploadVillageResponse"
                            }
                        }
                    }
                },
                400: {
                    description: "CSV file is required or invalid."
                },
                422: {
                    description: "District LGD code mapping validation failed."
                },
                500: {
                    description: "Failed to upload village data."
                }
            }
        }
    },
};