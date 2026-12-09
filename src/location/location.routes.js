import express from "express";
import multer from "multer";
import {
    stateList,
    districtList,
    villageList,uploadVillageDataController
} from "./location.controller.js";

const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 10 * 1024 * 1024 // 10 MB
    },
    fileFilter: (req, file, cb) => {
        const extension = file.originalname
            .split(".")
            .pop()
            .toLowerCase();

        if (extension !== "csv") {
            return cb(new Error("Only CSV files are supported."));
        }

        cb(null, true);
    }
});



const router = express.Router();
router.post(
    "/upload",
    upload.single("file"),
    uploadVillageDataController
);
router.get("/stateList", stateList);
router.get("/districtList", districtList);
router.get("/villageList", villageList);

export default router;