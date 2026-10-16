import express from "express";

import ExamQuestionController from "../controllers/examQuestionController.js";
import authMiddleware from "../middleware/authMiddleware.js";
import roleMiddleware  from "../middleware/roleMiddleware.js";


const router = express.Router();


router.use(authMiddleware);


// Listar questões de um exame

router.get("/exam/:examId",ExamQuestionController.byExam.bind(ExamQuestionController));
router.post("/",roleMiddleware(1),ExamQuestionController.add.bind(ExamQuestionController));
router.put("/:id",roleMiddleware(1),ExamQuestionController.update.bind(ExamQuestionController));
router.delete("/:id",roleMiddleware(1),ExamQuestionController.remove.bind(ExamQuestionController));


export default router;