
import axios from "axios";

const RESOURCE_ID = process.env.DATA_GOV_RESOURCE_ID;
const API_KEY = process.env.DATA_GOV_API_KEY;

const API_URL =
    `https://api.data.gov.in/resource/${RESOURCE_ID}`;

const PAGE_SIZE = 50;
const REQUEST_DELAY = 2000;
const MAX_RETRIES = 5;

const sleep = (ms) =>
    new Promise(resolve => setTimeout(resolve, ms));

const fetchPage = async (offset) => {

    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {

        try {
            console.log("Fetching Mandi API page:", {
                offset,
                limit: PAGE_SIZE,
                attempt
            });

            const response = await axios.get(API_URL, {
                params: {
                    "api-key": API_KEY,
                    format: "json",
                    limit: PAGE_SIZE,
                    offset
                },
                timeout: 120000
            });

            const data = response.data;

            if (!data || !Array.isArray(data.records)) {

                console.error("Unexpected data.gov.in response:", {
                    offset,
                    responseType: typeof data,
                    responseKeys:
                        data && typeof data === "object"
                            ? Object.keys(data)
                            : [],
                    responseBody:
                        typeof data === "string"
                            ? data.slice(0, 1000)
                            : JSON.stringify(data)?.slice(0, 1000)
                });

                throw new Error(
                    `Invalid data.gov.in response at offset ${offset}. ` +
                    "Check the response details in the server logs."
                );
            }

            return data;

        } catch (error) {

            const status = error.response?.status;

            const retryable =
                status === 429 ||
                status === 500 ||
                status === 502 ||
                status === 503 ||
                status === 504 ||
                error.code === "ECONNRESET" ||
                error.code === "ECONNABORTED" ||
                error.code === "ETIMEDOUT" ||
                error.code === "ERR_BAD_RESPONSE";

            if (!retryable || attempt === MAX_RETRIES) {
                console.error("Mandi API request failed:", {
                    offset,
                    status,
                    code: error.code,
                    attempt,
                    message: error.message
                });

                throw error;
            }

            const retryAfter = error.response?.headers?.["retry-after"];

            const delay = retryAfter && !isNaN(Number(retryAfter))
                ? Math.min(Number(retryAfter) * 1000, 120000)
                : Math.min(
                    5000 * Math.pow(2, attempt - 1),
                    60000
                );

            console.warn(
                `Mandi API retry ${attempt}/${MAX_RETRIES}. ` +
                `Waiting ${delay / 1000} seconds. Offset: ${offset}`
            );

            await sleep(delay);
        }
    }
};

export const fetchMandiPrices = async () => {

    if (!RESOURCE_ID || !API_KEY) {
        throw new Error(
            "DATA_GOV_RESOURCE_ID or DATA_GOV_API_KEY is missing."
        );
    }

    let offset = 0;
    let allRecords = [];
    let totalRecords = null;

    while (true) {

      if (
          totalRecords !== null &&
          offset >= totalRecords
      ) {
          break;
      }

      const data = await fetchPage(offset);
      const records = data.records;

      if (totalRecords === null) {
          const total = Number(data.total);

          totalRecords =
              Number.isFinite(total) && total >= 0
                  ? total
                  : null;
      }

      if (records.length === 0) {
          break;
      }

      allRecords.push(...records);

      console.log(
          `Fetched ${allRecords.length} / ${totalRecords} records`
      );

      offset += records.length;

      if (records.length < PAGE_SIZE) {
          break;
      }

      await sleep(REQUEST_DELAY);
  }

    console.log(
        "Total Mandi records fetched:",
        allRecords.length
    );

    return allRecords;
};
