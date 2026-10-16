import express from "express";

import ContactController
    from "../controllers/contactController.js";

import authMiddleware
    from "../middleware/authMiddleware.js";

import roleMiddleware
    from "../middleware/roleMiddleware.js";

import rateLimit
    from "../middleware/rateLimit.js";


const router = express.Router();


// ======================================================
// PÚBLICO — formulário de contacto do website.
// Rate limit: 5 mensagens por minuto por IP.
// ======================================================

router.post(
    "/",
    rateLimit({
        max: 5,
        windowMs: 60 * 1000
    }),
    ContactController.create.bind(
        ContactController
    )
);


// ======================================================
// ADMIN — leitura e gestão das mensagens recebidas
// ======================================================

router.get(
    "/",
    authMiddleware,
    roleMiddleware(1),
    ContactController.index.bind(
        ContactController
    )
);


router.patch(
    "/:id/read",
    authMiddleware,
    roleMiddleware(1),
    ContactController.markRead.bind(
        ContactController
    )
);


router.delete(
    "/:id",
    authMiddleware,
    roleMiddleware(1),
    ContactController.remove.bind(
        ContactController
    )
);


export default router;
