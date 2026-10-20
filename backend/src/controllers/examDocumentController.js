import ExamDocumentService   from "../services/examDocumentService.js";


class ExamDocumentController {

    async upload(req, res) {
        try {
            const document =
                await ExamDocumentService.upload(
                    req.params.examId,
                    req.file,
                    req.body?.document_type
                );


            return res
                .status(201)
                .json({
                    success: true,
                    message:
                        "Documento enviado com sucesso",
                    document
                });

        } catch (error) {

            return res
                .status(400)
                .json({
                    success: false,
                    message:
                        error.message
                });

        }

    }


    async byExam(req, res) {
        try {
            const documents =
                await ExamDocumentService
                    .findByExam(
                        req.params.examId
                    );


            return res.json({
                success: true,
                documents
            });

        } catch (error) {            return res
                .status(400)
                .json({
                    success: false,
                    message: error.message
                });

        }

    }


    // ==============================================
    // SERVIR O DOCUMENTO DO EXAME AO ALUNO
    // (stream do PDF do enunciado)
    // ==============================================

    async streamExamDocument(req, res) {
        try {

            const examId = req.params.examId;


            const found =
                await ExamDocumentService
                    .findExamDocument(examId);


            if (!found) {
                return res.status(404).json({
                    success: false,
                    message: "Documento do exame não disponível"
                });
            }


            const { document, absolutePath } = found;


            res.set("Content-Type", document.file_type || "application/pdf");

            if (document.file_size) {
                res.set("Content-Length", String(document.file_size));
            }


            return res.sendFile(absolutePath);

        } catch (error) {

            return res
                .status(500)
                .json({
                    success: false,
                    message: error.message
                });

        }

    }

}


export default new ExamDocumentController();