import express from "express";

import AssistantController
    from "../controllers/assistantController.js";

import clientAuthMiddleware
    from "../middleware/clientAuthMiddleware.js";

import authMiddleware
    from "../middleware/authMiddleware.js";

import roleMiddleware
    from "../middleware/roleMiddleware.js";

import rateLimit
    from "../middleware/rateLimit.js";


const router = express.Router();


// ======================================================
// PÚBLICO — assistente de estudos do website.
// Responde com base na base de dados (universidades,
// cursos, disciplinas, exames publicados).
// Rate limit: 10 mensagens por minuto por IP.
// ======================================================

router.post(
    "/chat",
    rateLimit({
        max: 10,
        windowMs: 60 * 1000
    }),
    AssistantController.chat.bind(
        AssistantController
    )
);


// ======================================================
// ÁREA DO ALUNO — mesma base de dados, com respostas
// das questões e dados de exames publicados.
// ======================================================

router.post(
    "/chat/client",
    rateLimit({
        max: 20,
        windowMs: 60 * 1000
    }),
    clientAuthMiddleware,
    AssistantController.clientChat.bind(
        AssistantController
    )
);


// ======================================================
// ÁREA ADMINISTRATIVA — inclui rascunhos, estados
// internos e gabaritos.
// ======================================================

router.post(
    "/chat/admin",
    rateLimit({
        max: 30,
        windowMs: 60 * 1000
    }),
    authMiddleware,
    roleMiddleware(1),
    AssistantController.adminChat.bind(
        AssistantController
    )
);


// ======================================================
// ADMIN — ver o contexto que seria enviado à IA
// (diagnóstico, sem gastar créditos)
// ======================================================

router.get(
    "/context",
    authMiddleware,
    roleMiddleware(1),
    AssistantController.contextPreview.bind(
        AssistantController
    )
);


router.get(
    "/status",
    AssistantController.status.bind(
        AssistantController
    )
);


export default router;
