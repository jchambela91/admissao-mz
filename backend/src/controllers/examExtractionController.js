import ExamExtractionService  from "../services/examExtractionService.js";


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