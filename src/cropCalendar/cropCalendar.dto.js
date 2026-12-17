
export const AddCalendarTaskDTO = {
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
            example: 12,
            description: "Farm ID belonging to the authenticated user"
        },
        cropId: {
            type: "integer",
            example: 21,
            description: "Crop ID"
        },
        title: {
            type: "string",
            maxLength: 200,
            example: "Check flower drop"
        },
        category: {
            type: "string",
            maxLength: 50,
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
            example: "09:00",
            description: "Task due time in HH:mm format"
        },
        reminder_date: {
            type: "string",
            format: "date",
            nullable: true,
            example: "2026-12-21"
        }
    }
};

export const CalendarTaskListQueryDTO = {
    type: "object",
    properties: {
        farmId: {
            type: "integer",
            example: 12
        },
        cropId: {
            type: "integer",
            example: 21
        },
        priority: {
            type: "string",
            enum: ["low", "normal", "high"],
            example: "normal"
        },
        fromDate: {
            type: "string",
            format: "date",
            example: "2026-12-01"
        },
        toDate: {
            type: "string",
            format: "date",
            example: "2026-12-31"
        }
    }
};

export const cropCalendarSchemas = {
    AddCalendarTaskDTO,
    CalendarTaskListQueryDTO
};

export const cropCalendarPaths = {

    // Add Calendar Task
    "/api/cropCalendar/addCalendarTask": {
        post: {
            tags: ["Crop Calendar"],
            summary: "Add Calendar Task",
            description:
                "Create a calendar task for a farm belonging to the authenticated user. User ID is extracted from JWT.",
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
                            $ref: "#/components/schemas/AddCalendarTaskDTO"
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

    // List Calendar Tasks
    "/api/cropCalendar/listCalendarTask": {
        get: {
            tags: ["Crop Calendar"],
            summary: "List Calendar Tasks",
            description:
                "Fetch calendar tasks belonging to the authenticated user. Supports optional filters.",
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

    "/api/cropCalendar/deleteCalendarTask/{taskId}": {
        delete: {
            tags: ["Crop Calendar"],
            summary: "Delete Calendar Task",
            description:
                "Soft delete a calendar task by setting task_status to 2. Only the task owner can delete it.",
            security: [
                {
                    bearerAuth: []
                }
            ],
            parameters: [
                {
                    name: "taskId",
                    in: "path",
                    required: true,
                    schema: {
                        type: "integer",
                        example: 15
                    },
                    description: "Calendar task ID"
                }
            ],
            responses: {
                200: {
                    description: "Calendar task deleted successfully."
                },
                400: {
                    description: "Invalid task ID."
                },
                401: {
                    description: "Unauthorized user."
                },
                404: {
                    description: "Task not found or already deleted."
                },
                500: {
                    description: "Internal server error."
                }
            }
        }
    }

};
