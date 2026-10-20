import express from "express";

import authMiddleware from "../middleware/authMiddleware.js";
import roleMiddleware from "../middleware/roleMiddleware.js";
import clientAuthMiddleware from "../middleware/clientAuthMiddleware.js";
import studyMaterialUpload from "../config/studyMaterialUpload.js";

import StudyMaterialController from "../controllers/studyMaterialController.js";


const router = express.Router();


// ==================================================
// ADMIN — gestão de materiais
// ==================================================

router.get(
    "/",
    authMiddleware,
    roleMiddleware(1),
    StudyMaterialController.indexAdmin.bind(StudyMaterialController)
);

router.post(
    "/",
    authMiddleware,
    roleMiddleware(1),
    studyMaterialUpload.single("file"),
    StudyMaterialController.create.bind(StudyMaterialController)
);

router.put(
    "/:id",
    authMiddleware,
    roleMiddleware(1),
    StudyMaterialController.update.bind(StudyMaterialController)
);

router.delete(
    "/:id",
    authMiddleware,
    roleMiddleware(1),
    StudyMaterialController.remove.bind(StudyMaterialController)
);


// ==================================================
// ALUNO — materiais, progresso e download
// ==================================================

// Progresso de uma disciplina (antes de /:subjectId/list
// não há conflito — /:subjectId/progress é distinto).
router.get(
    "/subject/:subjectId/progress",
    clientAuthMiddleware,
    StudyMaterialController.progress.bind(StudyMaterialController)
);

router.get(
    "/subject/:subjectId/list",
    clientAuthMiddleware,
    StudyMaterialController.indexStudent.bind(StudyMaterialController)
);

router.post(
    "/:id/open",
    clientAuthMiddleware,
    StudyMaterialController.markOpened.bind(StudyMaterialController)
);

router.get(
    "/:id/file",
    clientAuthMiddleware,
    StudyMaterialController.download.bind(StudyMaterialController)
);


export default router;
