import express from "express";

import ExamAttemptController
    from "../controllers/examAttemptController.js";

import authMiddleware
    from "../middleware/authMiddleware.js";

import clientAuthMiddleware
    from "../middleware/clientAuthMiddleware.js";

import roleMiddleware
    from "../middleware/roleMiddleware.js";


const router =
    express.Router();


// ======================================================
// STUDENT / CLIENT
// ======================================================

router.post(
    "/exam/:examId/start",

    clientAuthMiddleware,

    ExamAttemptController.start.bind(
        ExamAttemptController
    )
);


router.get(
    "/my",

    clientAuthMiddleware,

    ExamAttemptController.myAttempts.bind(
        ExamAttemptController
    )
);


router.get(
    "/:id/questions",

    clientAuthMiddleware,

    ExamAttemptController.questions.bind(
        ExamAttemptController
    )
);


router.patch(
    "/:id/cancel",

    clientAuthMiddleware,

    ExamAttemptController.cancel.bind(
        ExamAttemptController
    )
);


router.get(
    "/:id",

    clientAuthMiddleware,

    ExamAttemptController.show.bind(
        ExamAttemptController
    )
);


// ======================================================
// ADMIN
// ======================================================

router.get(
    "/",

    authMiddleware,

    roleMiddleware(1),

    ExamAttemptController.index.bind(
        ExamAttemptController
    )
);


export default router;

