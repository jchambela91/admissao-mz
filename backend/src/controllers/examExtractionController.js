import ExamExtractionService  from "../services/examExtractionService.js";
import ExtractedQuestionService from "../services/extractedQuestionService.js";


class ExamExtractionController {


    async start(req, res) {
        try {

            const {
                document_id
            } = req.body;


            const job =
                await ExamExtractionService.start(
                    req.params.examId,
                    document_id
                );


            return res
                .status(201)
                .json({
                    success: true,
                    message:
                        "Processo de extração criado",
                    job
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


    async show(req, res) {

        try {

            const job =
                await ExamExtractionService
                    .findJobById(
                        req.params.id
                    );


            return res.json({
                success: true,
                job
            });

        } catch (error) {

            return res
                .status(404)
                .json({
                    success: false,
                    message:
                        error.message
                });

        }

    }


    // ==============================================
    // QUESTÃO EM FALTA (extracção incompleta)
    // Cria a questão à mão com as alternativas A–E e a
    // resposta certa, para o exame poder ser publicado
    // completo.
    // ==============================================

    async createQuestion(
        req,
        res
    ) {

        try {

            const question =
                await ExtractedQuestionService.createForExam(
                    req.params.examId,
                    req.body || {}
                );


            return res
                .status(201)
                .json({
                    success: true,
                    message: "Questão adicionada ao exame.",
                    question
                });

        } catch (error) {

            return res
                .status(400)
                .json({
                    success: false,
                    message: error.message
                });

        }

    }


    async questionsByExam(
        req,
        res
    ) {

        try {

            const questions =
                await ExamExtractionService
                    .findQuestionsByExam(
                        req.params.examId
                    );


            return res.json({
                success: true,
                questions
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

}


export default new ExamExtractionController();