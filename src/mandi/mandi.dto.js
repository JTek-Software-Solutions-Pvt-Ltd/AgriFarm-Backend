
export const mandiSchemas = {};

export const mandiPaths = {
    "/api/mandi/historical": {
        post: {
            tags: ["Mandi"],
            summary: "Import last six months of Mandi prices",
            description:
                "Fetches historical mandi prices from data.gov.in, generates the Excel file and imports records into the crop price database.",
            security: [{ bearerAuth: [] }],
            responses: {
                200: {
                    description: "Historical mandi import completed"
                },
                400: {
                    description: "Invalid import request"
                },
                500: {
                    description: "Historical mandi import failed"
                }
            }
        }
    },

    "/api/mandi/daily": {
        post: {
            tags: ["Mandi"],
            summary: "Import daily Mandi prices",
            description:
                "Fetches recent mandi prices from data.gov.in and updates the crop price database.",
            security: [{ bearerAuth: [] }],
            responses: {
                200: {
                    description: "Daily mandi import completed"
                },
                500: {
                    description: "Daily mandi import failed"
                }
            }
        }
    }
};
