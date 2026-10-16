import express from "express";

import AssistantController
    from "../controllers/assistantController.js";

import rateLimit
    from "../middleware/rateLimit.js";


const router = express.Router();


// ======================================================
// PÚBLICO — assistente de estudos do website.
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


router.get(
    "/status",
    AssistantController.status.bind(
        AssistantController
    )
);


export default router;
