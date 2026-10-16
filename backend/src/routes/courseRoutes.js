import express from "express";
import CourseController from "../controllers/courseController.js";
import authMiddleware  from "../middleware/authMiddleware.js";
import roleMiddleware  from "../middleware/roleMiddleware.js";


const router =  express.Router();


router.get("/",CourseController.index.bind(CourseController));
router.get("/university/:universityId",CourseController.byUniversity.bind(CourseController));
router.get("/faculty/:facultyId",CourseController.byFaculty.bind(CourseController));
router.get("/:id",CourseController.show.bind(CourseController));
router.post("/",authMiddleware,roleMiddleware(1),CourseController.create.bind(CourseController));
router.put("/:id",authMiddleware,roleMiddleware(1),CourseController.update.bind(CourseController));
router.delete("/:id",authMiddleware,roleMiddleware(1),CourseController.delete.bind(CourseController));


export default router;