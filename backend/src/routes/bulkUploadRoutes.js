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

const handleUpload = (maxFiles) => (req, res, next) => {
    bulkUpload.array("files", maxFiles)(req, res, (error) => {
        if (!error) {
            return next();
        }

        const status =
            error.code === "LIMIT_FILE_SIZE" ||
            error.code === "LIMIT_FILE_COUNT"
                ? 413
                : 400;

        const message = error.code === "LIMIT_FILE_SIZE"
            ? "Cada PDF deve ter no máximo 50 MB."
            : error.code === "LIMIT_FILE_COUNT"
                ? `O limite deste envio é ${maxFiles} ficheiros.`
                : error.message || "Não foi possível receber os PDFs.";

        return res.status(status).json({
            success: false,
            message
        });
    });
};

router.use(authMiddleware, roleMiddleware(1));

// 20-30 enunciados de uma vez: cria os exames pela
// capa (disciplina/ano/variante/duração) e extrai as
// questões em fila.
router.post(
    "/exams",
    handleUpload(40),
    BulkUploadController.uploadExams.bind(
        BulkUploadController
    )
);

// 2-3 brochuras de respostas: detecta as secções
// (disciplina+ano+variante) e aplica as respostas às
// questões extraídas.
router.post(
    "/brochures",
    handleUpload(10),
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
