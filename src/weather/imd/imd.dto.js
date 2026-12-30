export const imdSchemas = {
    ImdStation: {
        type: "object",
        properties: {
            Station_Code: {
                type: "string",
                example: "IMD_STATION_CODE"
            },
            Station_Name: {
                type: "string",
                example: "ROURKELA"
            }
        }
    },

    ImdApiResponse: {
        type: "object",
        properties: {
            success: {
                type: "boolean",
                example: true
            },
            message: {
                type: "string",
                example: "IMD data fetched successfully."
            },
            provider: {
                type: "string",
                example: "IMD"
            },
            data: {
                type: "object",
                additionalProperties: true
            }
        }
    },

    ImdDistrictMappingSyncResponse: {
        type: "object",
        properties: {
            success: {
                type: "boolean",
                example: true
            },
            message: {
                type: "string",
                example: "IMD district mapping synchronization completed."
            },
            summary: {
                type: "object",
                properties: {
                    totalDistricts: {
                        type: "integer",
                        example: 750
                    },
                    alreadyMapped: {
                        type: "integer",
                        example: 10
                    },
                    updated: {
                        type: "integer",
                        example: 700
                    },
                    notMatched: {
                        type: "array",
                        items: {
                            type: "object",
                            properties: {
                                districtId: {
                                    type: "integer",
                                    example: 15
                                },
                                districtName: {
                                    type: "string",
                                    example: "Nellore"
                                },
                                stateName: {
                                    type: "string",
                                    example: "Andhra Pradesh"
                                }
                            }
                        }
                    },
                    ambiguous: {
                        type: "array",
                        items: {
                            type: "object",
                            properties: {
                                districtId: {
                                    type: "integer",
                                    example: 15
                                },
                                districtName: {
                                    type: "string",
                                    example: "Nellore"
                                },
                                stateName: {
                                    type: "string",
                                    example: "Andhra Pradesh"
                                }
                            }
                        }
                    }
                }
            }
        }
    }
};

const stationIdParameter = {
    name: "station_id",
    in: "query",
    required: true,
    schema: {
        type: "string",
        example: "42182"
    }
};

const districtIdParameter = {
    name: "district_id",
    in: "query",
    required: true,
    schema: {
        type: "string",
        example: "1"
    }
};

const imdResponses = {
    200: {
        description: "IMD data fetched successfully."
    },
    400: {
        description: "Required query parameter is missing."
    },
    502: {
        description: "Unable to fetch data from IMD."
    },
    504: {
        description: "IMD API request timed out."
    }
};

export const imdPaths = {

    "/api/weather/imd/current": {
        get: {
            tags: ["IMD Weather"],
            summary: "Get IMD current weather",
            parameters: [stationIdParameter],
            responses: imdResponses
        }
    },

    "/api/weather/imd/forecast": {
        get: {
            tags: ["IMD Weather"],
            summary: "Get IMD city forecast",
            parameters: [stationIdParameter],
            responses: imdResponses
        }
    },

    "/api/weather/imd/warnings": {
        get: {
            tags: ["IMD Weather"],
            summary: "Get IMD district warnings",
            parameters: [districtIdParameter],
            responses: imdResponses
        }
    },

    "/api/weather/imd/nowcast": {
        get: {
            tags: ["IMD Weather"],
            summary: "Get IMD district nowcast",
            parameters: [districtIdParameter],
            responses: imdResponses
        }
    },

    "/api/weather/imd/rainfall": {
        get: {
            tags: ["IMD Weather"],
            summary: "Get IMD district rainfall",
            parameters: [districtIdParameter],
            responses: imdResponses
        }
    },

    "/api/weather/imd/aws": {
        get: {
            tags: ["IMD Weather"],
            summary: "Get IMD AWS weather data",
            parameters: [
                {
                    name: "station_id",
                    in: "query",
                    required: false,
                    schema: {
                        type: "string",
                        example: "NDL"
                    }
                },
                {
                    name: "state_id",
                    in: "query",
                    required: false,
                    schema: {
                        type: "string",
                        example: "10"
                    }
                }
            ],
            responses: imdResponses
        }
    },

    "/api/weather/imd/stations": {
        get: {
            tags: ["IMD Weather"],
            summary: "Get nearest IMD weather station",
            description: "Find the nearest IMD city forecast station using farmer latitude and longitude.",
            security: [
                {
                    bearerAuth: []
                }
            ],
            parameters: [
                {
                    name: "latitude",
                    in: "query",
                    required: true,
                    schema: {
                        type: "number",
                        minimum: -90,
                        maximum: 90,
                        example: 19.8135
                    }
                },
                {
                    name: "longitude",
                    in: "query",
                    required: true,
                    schema: {
                        type: "number",
                        minimum: -180,
                        maximum: 180,
                        example: 85.8312
                    }
                }
            ],
            responses: {
                200: {
                    description: "Nearest IMD station fetched successfully."
                },
                400: {
                    description: "Invalid or missing coordinates."
                },
                404: {
                    description: "No valid IMD stations found."
                },
                502: {
                    description: "Unable to fetch IMD station mapping."
                }
            }
        }
    },

    "/api/weather/imd/district-mapping/sync": {
        post: {
            tags: ["IMD Weather"],
            summary: "Synchronize IMD district IDs",
            description: "Fetches IMD district and state mapping, matches it with the districts table, and stores the IMD Obj_id in districts.imd_district_id. Existing mappings are not overwritten.",
            security: [
                {
                    bearerAuth: []
                }
            ],
            responses: {
                200: {
                    description: "IMD district mapping synchronization completed.",
                    content: {
                        "application/json": {
                            schema: {
                                $ref: "#/components/schemas/ImdDistrictMappingSyncResponse"
                            }
                        }
                    }
                },
                500: {
                    description: "IMD district mapping synchronization failed."
                },
                502: {
                    description: "Unable to fetch district mapping from IMD."
                }
            }
        }
    }

};