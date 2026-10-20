import express from "express";

import EditalController
    from "../controllers/editalController.js";

import authMiddleware
    from "../middleware/authMiddleware.js";

import roleMiddleware
    from "../middleware/roleMiddleware.js";

import editalUpload
    from "../config/editalUpload.js";


const router = express.Router();


// ======================================================
// PÚBLICO — o website público lista os editais por
// universidade (abrem em nova aba no navegador).
// ======================================================

router.get(
    "/",
    EditalController.index.bind(
        EditalController
    )
);


// ======================================================
// ADMIN
// ======================================================

router.post(
    "/",
    authMiddleware,
    roleMiddleware(1),
    editalUpload.single(
        "document"
    ),
    EditalController.upload.bind(
        EditalController
    )
);


router.delete(
    "/:id",
    authMiddleware,
    roleMiddleware(1),
    EditalController.remove.bind(
        EditalController
    )
);


export default router;
