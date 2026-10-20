import ExamQuestionService from "../services/examQuestionService.js";


class ExamQuestionController {

    async add(req, res){
        try {
            const examQuestion =
                await ExamQuestionService.add(
                    req.body
                );


            return res
                .status(201)
                .json({
                    success: true,
                    message:
                        "Questão adicionada ao exame",
                    examQuestion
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

            const questions =
                await ExamQuestionService
                    .findByExam(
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


    async update(req, res) {

        try {

            const examQuestion =
                await ExamQuestionService
                    .update(
                        req.params.id,
                        req.body
                    );


            return res.json({
                success: true,
                message:
                    "Questão do exame atualizada",
                examQuestion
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


    async remove(req, res){
        try {
            const result =
                await ExamQuestionService
                    .remove(
                        req.params.id
                    );


            return res.json({
                success: true,
                ...result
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


export default new ExamQuestionController();