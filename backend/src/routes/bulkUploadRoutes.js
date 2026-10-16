import express from "express";

import BulkUploadController
    from "../controllers/bulkUploadController.js";

import authMiddleware
    from "../middleware/authMiddleware.js";
import roleMiddleware
    from "../middleware/roleMiddleware.js";
import bulkUpload
    from "../config/bulkUpload.js";

const router = express.Router();

router.use(authMiddleware, roleMiddleware(1));

// 20-30 enunciados de uma vez: cria os exames pela
// capa (disciplina/ano/variante/duração) e extrai as
// questões em fila.
router.post(
    "/exams",
    bulkUpload.array("files", 40),
    BulkUploadController.uploadExams.bind(
        BulkUploadController
    )
);

// 2-3 brochuras de respostas: detecta as secções
// (disciplina+ano+variante) e aplica as respostas às
// questões extraídas.
router.post(
    "/brochures",
    bulkUpload.array("files", 10),
    BulkUploadController.uploadBrochures.bind(
        BulkUploadController
    )
);

router.get(
    "/batches",
    BulkUploadController.indexBatches.bind(
        BulkUploadController
    )
);

// Publicar todos os exames concluídos do lote.
router.post(
    "/batches/:id/publish",
    BulkUploadController.publish.bind(
        BulkUploadController
    )
);

router.get(
    "/batches/:id",
    BulkUploadController.showBatch.bind(
        BulkUploadController
    )
);

export default router;
