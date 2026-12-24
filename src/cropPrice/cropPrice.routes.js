import express from "express";
import multer from "multer";
import { importCropPrices, getNearestMandis,cropPriceComparison,importCropPricesNewFormat } from "./cropPrice.controller.js";

const router = express.Router();

const allowedExtensions = new Set([".csv", ".xlsx", ".xls"]);

const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 10 * 1024 * 1024, // 10 MB
        files: 1
    },
    fileFilter: (_req, file, callback) => {
        const extension = file.originalname
            .slice(file.originalname.lastIndexOf("."))
            .toLowerCase();

        if (!allowedExtensions.has(extension)) {
            return callback(new Error("Only CSV, XLSX and XLS files are allowed."));
        }

        callback(null, true);
    }
});

router.post("/import", upload.single("file"), importCropPrices);
router.get("/nearest-mandis", getNearestMandis);
router.post("/compare", cropPriceComparison);
router.post(
    "/import-file-new-format",    
    upload.single("file"),
    importCropPricesNewFormat
);
export default router;
