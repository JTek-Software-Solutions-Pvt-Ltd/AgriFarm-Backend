
import {
    fetchMandiPrices
} from "./mandi.api.js";

import {
    filterMandiRecords,
    transformMandiRecords
} from "./mandi.transformer.js";

import {
    createMandiExcelBuffer
} from "./mandi.excel.js";

import {
    importCropPricesFromFile
} from "../cropPrice/cropPriceImport.service.js";


const formatDate = (date) => {
    return date.toISOString().slice(0, 10);
};


const getHistoricalRange = () => {
    const end = new Date();

    const start = new Date(end);
    start.setUTCMonth(start.getUTCMonth() - 6);

    return {
        fromDate: formatDate(start),
        toDate: formatDate(end)
    };
};


const getDailyRange = () => {
    const end = new Date();

    const start = new Date(end);
    start.setUTCDate(start.getUTCDate() - 6);

    return {
        fromDate: formatDate(start),
        toDate: formatDate(end)
    };
};


export const importMandiPricesFromAPI = async ({
    type = "daily",
    importedBy = null
}) => {

    const range = type === "historical"
        ? getHistoricalRange()
        : getDailyRange();

    console.log("Mandi import started:", {
        type,
        ...range
    });

    // STEP 1: Fetch API records
    const apiRecords = await fetchMandiPrices();

    const dateSummary = {};

    for (const record of apiRecords) {
        const date = record.arrival_date || "Missing date";

        dateSummary[date] = (dateSummary[date] || 0) + 1;
    }

    console.log("Mandi records by arrival date:", dateSummary);

    console.log("Total API records:", apiRecords.length);

    // STEP 2: Filter records by date
    const filteredRecords = filterMandiRecords(
        apiRecords,
        range.fromDate,
        range.toDate
    );

    console.log("Filtered records:", filteredRecords.length);

    if (!filteredRecords.length) {
        return {
            message: "No mandi records found for the selected date range.",
            type,
            ...range,
            totalRecords: 0
        };
    }

    // STEP 3: Transform records
    const excelRows = transformMandiRecords(filteredRecords);

    // STEP 4: Generate Excel buffer
    const buffer = await createMandiExcelBuffer(excelRows);

    // STEP 5: Import into PostgreSQL
    const result = await importCropPricesFromFile({
        buffer,
        originalname:
            `mandi_${type}_${range.fromDate}_${range.toDate}.xlsx`,
        importedBy
    });

    return {
        message: "Mandi price import completed successfully.",
        type,
        ...range,
        fetchedRecords: apiRecords.length,
        filteredRecords: filteredRecords.length,
        ...result
    };
};
