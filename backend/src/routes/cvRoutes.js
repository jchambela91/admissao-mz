import express from "express";
import CvController from "../controllers/cvController.js";
import clientAuthMiddleware from "../middleware/clientAuthMiddleware.js";

const router = express.Router();

router.get("/me", clientAuthMiddleware, CvController.show.bind(CvController));
router.put("/me", clientAuthMiddleware, CvController.save.bind(CvController));

export default router;
