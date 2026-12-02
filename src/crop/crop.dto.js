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
    }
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
    }

};