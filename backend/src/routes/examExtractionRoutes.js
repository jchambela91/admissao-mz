import express from "express";

import ExamExtractionController from "../controllers/examExtractionController.js";
import ExtractedQuestionController from "../controllers/extractedQuestionController.js";

import authMiddleware from "../middleware/authMiddleware.js";
import roleMiddleware  from "../middleware/roleMiddleware.js";


const router = express.Router();


router.use(authMiddleware,roleMiddleware(1));
router.post("/exams/:examId/extract",ExamExtractionController.start.bind(ExamExtractionController
    )
);
router.get("/jobs/:id",
    ExamExtractionController.show.bind(
        ExamExtractionController
    )
);



router.get(
    "/exams/:examId/questions",
    ExamExtractionController
        .questionsByExam.bind(
            ExamExtractionController
        )
);


// Questão em falta (a extracção do PDF não a apanhou)

router.post(
    "/exams/:examId/questions",
    ExamExtractionController
        .createQuestion.bind(
            ExamExtractionController
        )
);


// Questão extraída

router.get(
    "/questions/:id",
    ExtractedQuestionController.show.bind(
        ExtractedQuestionController
    )
);


// Corrigir

router.put(
    "/questions/:id",
    ExtractedQuestionController.update.bind(
        ExtractedQuestionController
    )
);


// Aprovar

router.post(
    "/questions/:id/approve",
    ExtractedQuestionController.approve.bind(
        ExtractedQuestionController
    )
);


// Rejeitar

router.post(
    "/questions/:id/reject",
    ExtractedQuestionController.reject.bind(
        ExtractedQuestionController
    )
);


export default router;