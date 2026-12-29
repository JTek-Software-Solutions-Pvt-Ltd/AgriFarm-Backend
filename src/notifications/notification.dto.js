
export const notificationSchemas = {

    RegisterDeviceDTO: {
        type: "object",
        required: ["device_token", "device_type"],
        properties: {
            device_token: {
                type: "string",
                example: "fcm_device_registration_token"
            },
            device_type: {
                type: "string",
                enum: ["web", "android", "ios"],
                example: "android"
            },
            device_name: {
                type: "string",
                example: "Samsung Galaxy"
            }
        }
    },

    RemoveDeviceDTO: {
        type: "object",
        required: ["device_token"],
        properties: {
            device_token: {
                type: "string",
                example: "fcm_device_registration_token"
            }
        }
    },

    NotificationDTO: {
        type: "object",
        properties: {
            id: {
                type: "integer",
                example: 101
            },
            notification_type: {
                type: "string",
                enum: ["alert", "advisory", "reminder", "update"],
                example: "alert"
            },
            category: {
                type: "string",
                enum: [
                    "weather",
                    "crops",
                    "mandi",
                    "disease",
                    "calendar",
                    "system"
                ],
                example: "weather"
            },
            priority: {
                type: "string",
                enum: ["low", "normal", "high", "critical"],
                example: "high"
            },
            title: {
                type: "string",
                example: "Sustained high humidity watch"
            },
            message: {
                type: "string",
                example: "Scout the crop for visible symptoms."
            },
            action_url: {
                type: "string",
                nullable: true,
                example: "/weather"
            },
            metadata: {
                type: "object",
                additionalProperties: true,
                example: {
                    district_id: 634
                }
            },
            is_read: {
                type: "boolean",
                example: false
            },
            read_at: {
                type: "string",
                format: "date-time",
                nullable: true
            },
            created_at: {
                type: "string",
                format: "date-time"
            }
        }
    },

    NotificationListDTO: {
        type: "object",
        properties: {
            total: {
                type: "integer",
                example: 25
            },
            page: {
                type: "integer",
                example: 1
            },
            limit: {
                type: "integer",
                example: 20
            },
            totalPages: {
                type: "integer",
                example: 2
            },
            notifications: {
                type: "array",
                items: {
                    $ref: "#/components/schemas/NotificationDTO"
                }
            }
        }
    },

    UnreadCountDTO: {
        type: "object",
        properties: {
            unreadCount: {
                type: "integer",
                example: 3
            }
        }
    },

    DeviceResponseDTO: {
        type: "object",
        properties: {
            id: {
                type: "integer",
                example: 1
            },
            user_id: {
                type: "integer",
                example: 2
            },
            device_type: {
                type: "string",
                example: "android"
            },
            device_name: {
                type: "string",
                example: "Samsung Galaxy"
            },
            is_active: {
                type: "boolean",
                example: true
            }
        }
    },

    CommonResponseDTO: {
        type: "object",
        properties: {
            success: {
                type: "boolean",
                example: true
            },
            message: {
                type: "string",
                example: "Operation completed successfully."
            }
        }
    }
};


// Common response helper
const successResponse = (description, schema) => ({
    description,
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
                        example: description
                    },
                    data: schema
                        ? { $ref: `#/components/schemas/${schema}` }
                        : { type: "object" }
                }
            }
        }
    }
});

const errorResponses = {
    400: {
        description: "Bad request"
    },
    401: {
        description: "Unauthorized"
    },
    404: {
        description: "Resource not found"
    },
    500: {
        description: "Internal server error"
    }
};

const auth = [{ bearerAuth: [] }];


// Swagger API paths
export const notificationPaths = {

    "/api/notifications/register-device": {
        post: {
            tags: ["Notifications"],
            summary: "Register user device",
            description: "Register or update Firebase device token.",
            security: auth,
            requestBody: {
                required: true,
                content: {
                    "application/json": {
                        schema: {
                            $ref: "#/components/schemas/RegisterDeviceDTO"
                        }
                    }
                }
            },
            responses: {
                200: successResponse(
                    "Device registered successfully.",
                    "DeviceResponseDTO"
                ),
                ...errorResponses
            }
        }
    },

    "/api/notifications/list": {
        get: {
            tags: ["Notifications"],
            summary: "Get notification list",
            description: "Retrieve notifications for authenticated user.",
            security: auth,
            parameters: [
                {
                    name: "category",
                    in: "query",
                    schema: {
                        type: "string",
                        enum: [
                            "weather",
                            "crops",
                            "mandi",
                            "disease",
                            "calendar",
                            "system"
                        ]
                    }
                },
                {
                    name: "unread",
                    in: "query",
                    schema: {
                        type: "boolean",
                        default: false
                    }
                },
                {
                    name: "search",
                    in: "query",
                    schema: {
                        type: "string"
                    }
                },
                {
                    name: "page",
                    in: "query",
                    schema: {
                        type: "integer",
                        default: 1
                    }
                },
                {
                    name: "limit",
                    in: "query",
                    schema: {
                        type: "integer",
                        default: 20
                    }
                }
            ],
            responses: {
                200: successResponse(
                    "Notifications retrieved successfully.",
                    "NotificationListDTO"
                ),
                ...errorResponses
            }
        }
    },

    "/api/notifications/unread-count": {
        get: {
            tags: ["Notifications"],
            summary: "Get unread notification count",
            security: auth,
            responses: {
                200: successResponse(
                    "Unread notification count retrieved successfully.",
                    "UnreadCountDTO"
                ),
                ...errorResponses
            }
        }
    },

    "/api/notifications/{id}/read": {
        patch: {
            tags: ["Notifications"],
            summary: "Mark notification as read",
            security: auth,
            parameters: [
                {
                    name: "id",
                    in: "path",
                    required: true,
                    schema: {
                        type: "integer"
                    }
                }
            ],
            responses: {
                200: successResponse(
                    "Notification marked as read.",
                    "NotificationDTO"
                ),
                ...errorResponses
            }
        }
    },

    "/api/notifications/read-all": {
        patch: {
            tags: ["Notifications"],
            summary: "Mark all notifications as read",
            security: auth,
            responses: {
                200: successResponse(
                    "All notifications marked as read.",
                    "CommonResponseDTO"
                ),
                ...errorResponses
            }
        }
    },

    "/api/notifications/{id}/dismiss": {
        patch: {
            tags: ["Notifications"],
            summary: "Dismiss notification",
            security: auth,
            parameters: [
                {
                    name: "id",
                    in: "path",
                    required: true,
                    schema: {
                        type: "integer"
                    }
                }
            ],
            responses: {
                200: successResponse(
                    "Notification dismissed successfully.",
                    "NotificationDTO"
                ),
                ...errorResponses
            }
        }
    },

    "/api/notifications/device-token": {
        delete: {
            tags: ["Notifications"],
            summary: "Deactivate device token",
            security: [],
            requestBody: {
                required: true,
                content: {
                    "application/json": {
                        schema: {
                            $ref: "#/components/schemas/RemoveDeviceDTO"
                        }
                    }
                }
            },
            responses: {
                200: successResponse(
                    "Device token deactivated successfully.",
                    "CommonResponseDTO"
                ),
                ...errorResponses
            }
        }
    },
    "/api/notifications/weather-alert/process": {
        post: {
            tags: ["Notifications"],
            summary: "Process IMD weather alerts",
            description: "Fetches IMD district warnings and nowcast data, identifies weather alerts and creates notifications for affected active users.",
            security: [],

            responses: {
                200: {
                    description: "Weather alert processing completed successfully.",
                    content: {
                        "application/json": {
                            schema: {
                                $ref: "#/components/schemas/WeatherAlertProcessResponseDTO"
                            }
                        }
                    }
                },

                401: {
                    description: "Unauthorized"
                },

                500: {
                    description: "Internal server error",
                    content: {
                        "application/json": {
                            schema: {
                                $ref: "#/components/schemas/WeatherAlertErrorDTO"
                            }
                        }
                    }
                }
            }
        }
    }
};
