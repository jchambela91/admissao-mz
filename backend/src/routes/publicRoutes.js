import express from "express";
import PublicController from "../controllers/publicController.js";

const router = express.Router();

router.get("/stats", PublicController.stats.bind(PublicController));
router.get("/home", PublicController.home.bind(PublicController));
router.get("/exams", PublicController.exams.bind(PublicController));

export default router;
