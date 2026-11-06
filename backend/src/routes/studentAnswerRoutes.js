
import express from "express";
import StudentAnswerController from "../controllers/studentAnswerController.js";

import clientAuthMiddleware from "../middleware/clientAuthMiddleware.js";

import rateLimit from "../middleware/rateLimit.js";


const router = express.Router();


// ======================================================
// TODAS AS ROTAS SÃO PARA CLIENTES AUTENTICADOS
// ======================================================

router.use(clientAuthMiddleware);


// ======================================================
// GUARDAR / ALTERAR RESPOSTA
// POST
// /api/v1/student-answers/:attemptId/answer
// ======================================================

router.post("/:attemptId/answer",StudentAnswerController.answer.bind(StudentAnswerController));


// ======================================================
// REMOVER RESPOSTA
// DELETE
// /api/v1/student-answers/:attemptId/question/:examQuestionId
// ======================================================

router.delete("/:attemptId/question/:examQuestionId",StudentAnswerController.removeAnswer.bind(
        StudentAnswerController
    )
);


// ======================================================
// OBTER RESPOSTAS DA TENTATIVA
// GET
// /api/v1/student-answers/:attemptId
// ======================================================

router.get("/:attemptId",StudentAnswerController.findByAttempt.bind(
        StudentAnswerController
    )
);


// ======================================================
// SUBMETER EXAME
// POST
// /api/v1/student-answers/:attemptId/submit
// ======================================================

router.post("/:attemptId/submit",StudentAnswerController.submit.bind(
        StudentAnswerController
    )
);


// ======================================================
// EXPLICAR RESPOSTA COM IA
// POST
// /api/v1/student-answers/:attemptId/question/:examQuestionId/explanation
// ======================================================

router.post("/:attemptId/question/:examQuestionId/explanation",StudentAnswerController.explain.bind(
        StudentAnswerController
    )
);


// ======================================================
// PERGUNTAR À IA SOBRE UMA QUESTÃO
// POST
// /api/v1/student-answers/:attemptId/question/:examQuestionId/ask
// Rate limit: 12 perguntas por minuto por IP.
// ======================================================

router.post("/:attemptId/question/:examQuestionId/ask",
    rateLimit({
        max: 12,
        windowMs: 60 * 1000
    }),
    StudentAnswerController.ask.bind(
        StudentAnswerController
    )
);


// ======================================================
// OBTER RESULTADO
// GET
// /api/v1/student-answers/:attemptId/result
// ======================================================

router.get("/:attemptId/result",StudentAnswerController.result.bind(
        StudentAnswerController
    )
);


export default router;

