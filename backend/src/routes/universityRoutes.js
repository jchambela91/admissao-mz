import express from "express";

import UniversityController  from "../controllers/universityController.js";
import authMiddleware  from "../middleware/authMiddleware.js";
import roleMiddleware  from "../middleware/roleMiddleware.js";

const router = express.Router();

router.get("/",UniversityController.index.bind(UniversityController));
router.get("/:id",UniversityController.show.bind(UniversityController));
router.post("/",authMiddleware,roleMiddleware(1),UniversityController.create.bind(UniversityController));
router.put("/:id",authMiddleware,roleMiddleware(1),UniversityController.update.bind(UniversityController));
router.delete("/:id",authMiddleware,roleMiddleware(1),UniversityController.delete.bind(UniversityController));

export default router;