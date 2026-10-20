import {
    startExamBatch,
    startBrochureBatch,
    publishBatch,
    getBatch,
    listBatches
} from "../services/bulkUploadService.js";

// =====================================================
// CONTROLADOR DO UPLOAD EM MASSA
//
// POST /bulk-upload/exams      (20-30 enunciados)
// POST /bulk-upload/brochures  (2-3 brochuras)
// GET  /bulk-upload/batches/:id  (progresso)
// GET  /bulk-upload/batches      (últimos lotes)
// =====================================================

class BulkUploadController {

    async uploadExams(req, res) {
        try {

            const files = req.files || [];

            if (files.length === 0) {
                return res.status(400).json({
                    success: false,
                    message:
                        "Envie pelo menos um PDF de enunciado."
                });
            }

            const batch =
                startExamBatch(files);

            return res.status(202).json({
                success: true,
                message:
                    `${files.length} ficheiro(s) na fila. ` +
                    "O processamento corre em segundo plano.",
                batch
            });

        } catch (error) {
            return res.status(500).json({
                success: false,
                message: error.message
            });
        }
    }


    async uploadBrochures(req, res) {
        try {

            const files = req.files || [];

            if (files.length === 0) {
                return res.status(400).json({
                    success: false,
                    message:
                        "Envie pelo menos uma brochura PDF."
                });
            }

            const batch =
                startBrochureBatch(files);

            return res.status(202).json({
                success: true,
                message:
                    `${files.length} brochura(s) na fila.`,
                batch
            });

        } catch (error) {
            return res.status(500).json({
                success: false,
                message: error.message
            });
        }
    }


    async showBatch(req, res) {
        const batch = getBatch(req.params.id);

        if (!batch) {
            return res.status(404).json({
                success: false,
                message:
                    "Lote não encontrado (a memória do " +
                    "servidor foi reiniciada?)."
            });
        }

        return res.json({ success: true, batch });
    }


    async indexBatches(req, res) {
        return res.json({
            success: true,
            batches: listBatches()
        });
    }


    // ======================================================
    // PUBLICAR OS EXAMES DO LOTE
    //
    // Publicação EM SEGUNDO PLANO: cria tópicos com o nome
    // do exame, aprova as questões e publica, um exame de
    // cada vez. Devolve 202 de imediato; o frontend faz
    // poll de GET /batches/:id a ler publish.status.
    // ======================================================

    async publish(req, res) {
        try {

            const batch =
                await publishBatch(req.params.id);

            if (!batch) {
                return res.status(404).json({
                    success: false,
                    message:
                        "Lote não encontrado (a memória do " +
                        "servidor foi reiniciada?)."
                });
            }

            return res.status(202).json({
                success: true,
                message:
                    batch.publish.status === "processing"
                        ? "Publicação iniciada. A acompanhar o progresso..."
                        : batch.publish.message,
                batch
            });

        } catch (error) {
            return res.status(500).json({
                success: false,
                message: error.message
            });
        }
    }

}


export default new BulkUploadController();
