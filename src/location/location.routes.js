import express from "express";

import {
    stateList,
    districtList,
    villageList
} from "./location.controller.js";

const router = express.Router();

router.get("/stateList", stateList);
router.get("/districtList", districtList);
router.get("/villageList", villageList);

export default router;