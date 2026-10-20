import express from "express";

import ReportController
    from "../controllers/reportController.js";

import authMiddleware
    from "../middleware/authMiddleware.js";

import roleMiddleware
    from "../middleware/roleMiddleware.js";


const router = express.Router();


// Relatórios: apenas administrador
router.get(
    "/overview",
    authMiddleware,
    roleMiddleware(1),
    ReportController.overview.bind(ReportController)
);


export default router;
