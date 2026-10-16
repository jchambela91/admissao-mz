import express from "express";

import TopicController from "../controllers/topicController.js";

import authMiddleware
    from "../middleware/authMiddleware.js";

import roleMiddleware
    from "../middleware/roleMiddleware.js";


const router =
    express.Router();


router.get(
    "/",
    TopicController.index.bind(
        TopicController
    )
);


router.get(
    "/subject/:subjectId",
    TopicController.bySubject.bind(
        TopicController
    )
);


router.get(
    "/:id",
    TopicController.show.bind(
        TopicController
    )
);


router.post(
    "/",
    authMiddleware,
    roleMiddleware(1),

    TopicController.create.bind(
        TopicController
    )
);


router.put(
    "/:id",
    authMiddleware,
    roleMiddleware(1),

    TopicController.update.bind(
        TopicController
    )
);


router.delete(
    "/:id",
    authMiddleware,
    roleMiddleware(1),

    TopicController.delete.bind(
        TopicController
    )
);


export default router;