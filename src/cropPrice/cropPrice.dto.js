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
