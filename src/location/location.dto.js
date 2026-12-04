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
            description: "Get districts based on state ID.",
            operationId: "getDistrictList",

            parameters: [
                {
                    name: "state_id",
                    in: "query",
                    required: true,
                    schema: {
                        type: "integer"
                    },
                    example: 36
                }
            ],

            responses: {
                200: {
                    description: "District list fetched successfully.",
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
                                        example: "District list fetched successfully."
                                    },
                                    total: {
                                        type: "integer",
                                        example: 2
                                    },
                                    data: {
                                        type: "array",
                                        items: {
                                            $ref: "#/components/schemas/District"
                                        }
                                    }
                                }
                            }
                        }
                    }
                },
                400: {
                    description: "Valid state_id is required."
                },
                500: {
                    description: "Internal server error."
                }
            }
        }
    },

    // Village list
    "/api/location/villageList": {
        get: {
            tags: ["Location"],
            summary: "Get village list",
            description: "Get villages based on district ID.",
            operationId: "getVillageList",

            parameters: [
                {
                    name: "district_id",
                    in: "query",
                    required: true,
                    schema: {
                        type: "integer"
                    },
                    example: 520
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
                    description: "Valid district_id is required."
                },
                500: {
                    description: "Internal server error."
                }
            }
        }
    }
};