import express from "express";

import SubjectController from "../controllers/subjectController.js";
import authMiddleware from "../middleware/authMiddleware.js";
import roleMiddleware   from "../middleware/roleMiddleware.js";


const router = express.Router();


router.get("/",SubjectController.index.bind(SubjectController));
// Associar disciplina ao curso
router.post("/course",authMiddleware,roleMiddleware(1),SubjectController.addToCourse.bind(SubjectController
    )
);
router.get("/course/:courseId",SubjectController.byCourse.bind(SubjectController));

router.get("/:id",SubjectController.show.bind(SubjectController));
router.post("/",authMiddleware,roleMiddleware(1),SubjectController.create.bind(SubjectController));
router.put("/:id",authMiddleware,roleMiddleware(1),SubjectController.update.bind(SubjectController));
router.put("/course/:courseId/:subjectId",authMiddleware,roleMiddleware(1),SubjectController.updateCourseSubject.bind(
        SubjectController
    )
);
router.delete("/:id",authMiddleware,roleMiddleware(1),SubjectController.delete.bind(SubjectController));



// Remover disciplina do curso

router.delete("/course/:courseId/:subjectId",authMiddleware,roleMiddleware(1),SubjectController.removeFromCourse.bind(
        SubjectController
    )
);


export default router;