import express from "express";
import QuestionController from "../controllers/questionController.js";
import authMiddleware  from "../middleware/authMiddleware.js";
import roleMiddleware  from "../middleware/roleMiddleware.js";


const router = express.Router();


// Questões por tópico

router.get("/topic/:topicId",authMiddleware,QuestionController.byTopic.bind(QuestionController));
router.get("/",authMiddleware,QuestionController.index.bind(QuestionController));
router.get("/:id",authMiddleware,QuestionController.show.bind(QuestionController));
router.post("/",authMiddleware,roleMiddleware(1),QuestionController.create.bind(QuestionController));

// Gerar explicação com IA (admin, requires chave AI_API_KEY)
router.post("/explain",authMiddleware,roleMiddleware(1),QuestionController.explain.bind(QuestionController));
router.put("/:id",authMiddleware,roleMiddleware(1),QuestionController.update.bind(QuestionController));
router.delete("/:id",authMiddleware,roleMiddleware(1),QuestionController.delete.bind(QuestionController));


export default router;