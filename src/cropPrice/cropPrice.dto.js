export const cropPriceImportPaths = {
    "/api/cropPrice/import": {
        post: {
            tags: ["Crop Price"],
            summary: "Import crop prices from CSV or Excel",
            description:
                "Creates missing crops and mandis. State and district must already exist. " +
                "Imports daily historical prices and updates duplicate records for the same source.",
            security: [{ bearerAuth: [] }],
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
                                    description: "CSV, XLSX or XLS file (maximum 10 MB)"
                                }
                            }
                        }
                    }
                }
            },
            responses: {
                200: {
                    description: "Import completed. Response includes inserted, updated and failed row counts."
                },
                400: {
                    description: "Missing file, unsupported file type or invalid workbook."
                },
                500: {
                    description: "Import failed and transaction was rolled back."
                }
            }
        }
    },
    "/api/cropPrice/import-file-new-format": {
        post: {
            tags: ["Crop Price"],
            summary: "Import crop prices using new CSV format",
            description:
                "Uploads a CSV file with Arrival_Date in the first column. Commodity_Code is ignored.",
            security: [
                {
                    bearerAuth: []
                }
            ],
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
                                    description: "Upload crop price CSV file"
                                }
                            }
                        }
                    }
                }
            },
            responses: {
                200: {
                    description: "Crop prices imported successfully"
                },
                400: {
                    description: "Invalid file or missing upload"
                },
                401: {
                    description: "Unauthorized"
                },
                500: {
                    description: "Internal server error"
                }
            }
        }
    }
};


export const nearestMandiPaths = {
    "/api/cropPrice/nearest-mandis": {
        get: {
            tags: ["Crop Price"],
            summary: "Get nearest 10 mandis by crop",
            description:
                "Returns nearest mandis using user coordinates. If coordinates are unavailable, falls back to district-wise and then state-wise mandi prices.",
            parameters: [
                {
                    name: "userId",
                    in: "query",
                    required: true,
                    schema: {
                        type: "integer",
                        example: 2
                    }
                },
                {
                    name: "cropId",
                    in: "query",
                    required: true,
                    schema: {
                        type: "integer",
                        example: 1
                    }
                },
                {
                    name: "stateId",
                    in: "query",
                    required: false,
                    schema: {
                        type: "integer",
                        example: 55
                    }
                },
                {
                    name: "districtId",
                    in: "query",
                    required: false,
                    schema: {
                        type: "integer",
                        example: 97
                    }
                }
            ],
            responses: {
                200: {
                    description: "Mandi prices retrieved successfully",
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                properties: {
                                    success: {
                                        type: "boolean",
                                        example: true
                                    },
                                    searchType: {
                                        type: "string",
                                        enum: [
                                            "nearest",
                                            "district",
                                            "state"
                                        ],
                                        example: "nearest"
                                    },
                                    message: {
                                        type: "string",
                                        example:
                                            "Nearest mandis retrieved successfully."
                                    },
                                    total: {
                                        type: "integer",
                                        example: 10
                                    },
                                    data: {
                                        type: "array",
                                        items: {
                                            type: "object",
                                            properties: {
                                                mandi_id: {
                                                    type: "integer",
                                                    example: 70
                                                },
                                                mandi_name: {
                                                    type: "string",
                                                    example: "Ganaur APMC"
                                                },
                                                district_id: {
                                                    type: "integer",
                                                    example: 12
                                                },
                                                district_name: {
                                                    type: "string",
                                                    example: "Sonipat"
                                                },
                                                state_id: {
                                                    type: "integer",
                                                    example: 20
                                                },
                                                state_name: {
                                                    type: "string",
                                                    example: "Haryana"
                                                },
                                                min_price: {
                                                    type: "number",
                                                    example: 1800
                                                },
                                                max_price: {
                                                    type: "number",
                                                    example: 2400
                                                },
                                                modal_price: {
                                                    type: "number",
                                                    example: 2100
                                                },
                                                market_date: {
                                                    type: "string",
                                                    format: "date",
                                                    example: "2026-12-03"
                                                },
                                                price_unit: {
                                                    type: "string",
                                                    example: "Quintal"
                                                },
                                                latitude: {
                                                    type: "number",
                                                    nullable: true
                                                },
                                                longitude: {
                                                    type: "number",
                                                    nullable: true
                                                },
                                                distance_km: {
                                                    type: "number",
                                                    nullable: true,
                                                    example: 12.45
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                },
                400: {
                    description: "Invalid or missing parameters"
                },
                404: {
                    description: "User or mandi prices not found"
                },
                500: {
                    description: "Internal server error"
                }
            }
        }
    }
};



export const cropPriceComparisonSchemas = {
    CropPriceComparisonRequest: {
        type: "object",
        required: ["crop_id", "days"],
        properties: {
            crop_id: {
                type: "integer",
                example: 1,
                description: "Crop ID"
            },
            days: {
                type: "integer",
                minimum: 1,
                maximum: 90,
                default: 2,
                example: 2,
                description: "Number of calendar days to compare, including today"
            },
            state_id: {
                type: "integer",
                nullable: true,
                example: 54,
                description: "Optional state ID"
            },
            district_id: {
                type: "integer",
                nullable: true,
                example: 133,
                description: "Optional district ID"
            }
        }
    },

    CropPriceComparisonResponse: {
        type: "object",
        properties: {
            success: {
                type: "boolean",
                example: true
            },
            message: {
                type: "string",
                example: "Crop price comparison retrieved successfully."
            },
            filters: {
                type: "object",
                properties: {
                    crop_id: { type: "integer", example: 1 },
                    days: { type: "integer", example: 2 },
                    state_id: {
                        type: "integer",
                        nullable: true,
                        example: 54
                    },
                    district_id: {
                        type: "integer",
                        nullable: true,
                        example: 133
                    }
                }
            },
            total: {
                type: "integer",
                example: 2
            },
            data: {
                type: "array",
                items: {
                    type: "object",
                    properties: {
                        crop_id: { type: "integer", example: 1 },
                        crop_name: { type: "string", example: "Rice" },
                        mandi_id: { type: "integer", example: 10 },
                        mandi_name: { type: "string", example: "Example Mandi" },
                        district_id: { type: "integer", example: 133 },
                        district_name: { type: "string", example: "Mayurbhanj" },
                        state_id: { type: "integer", example: 54 },
                        state_name: { type: "string", example: "Odisha" },
                        market_date: {
                            type: "string",
                            format: "date",
                            example: "2026-12-08"
                        },
                        previous_market_date: {
                            type: "string",
                            format: "date",
                            nullable: true,
                            example: "2026-12-07"
                        },
                        min_price: { type: "number", example: 2100 },
                        max_price: { type: "number", example: 2400 },
                        modal_price: { type: "number", example: 2250 },
                        previous_modal_price: {
                            type: "number",
                            nullable: true,
                            example: 2200
                        },
                        price_difference: {
                            type: "number",
                            nullable: true,
                            example: 50
                        },
                        price_change_percentage: {
                            type: "number",
                            nullable: true,
                            example: 2.27
                        },
                        price_trend: {
                            type: "string",
                            enum: [
                                "INCREASED",
                                "DECREASED",
                                "UNCHANGED",
                                "NO_PREVIOUS_DATA"
                            ],
                            example: "INCREASED"
                        }
                    }
                }
            }
        }
    }
};

export const cropPriceComparisonPaths = {
    "/api/cropPrice/compare": {
        post: {
            tags: ["Crop Price"],
            summary: "Compare crop prices for the selected number of days",
            description:
                "Fetch crop prices for the last N calendar days with optional state and district filters. Compares modal prices with the previous available market date for each mandi, variety, grade and source.",
            operationId: "cropPriceComparison",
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
                            $ref: "#/components/schemas/CropPriceComparisonRequest"
                        },
                        example: {
                            crop_id: 1,
                            days: 2,
                            state_id: 54,
                            district_id: 133
                        }
                    }
                }
            },
            responses: {
                200: {
                    description: "Crop price comparison retrieved successfully",
                    content: {
                        "application/json": {
                            schema: {
                                $ref: "#/components/schemas/CropPriceComparisonResponse"
                            }
                        }
                    }
                },
                400: {
                    description: "Invalid request parameters"
                },
                500: {
                    description: "Internal server error"
                }
            }
        }
    }
};
