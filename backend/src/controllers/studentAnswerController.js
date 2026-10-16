
import StudentAnswerService
    from "../services/studentAnswerService.js";


class StudentAnswerController {


    // =====================================================
    // GUARDAR / ALTERAR RESPOSTA
    // =====================================================

    async answer(req, res) {

        try {

            const answer =
                await StudentAnswerService.answer(
                    req.params.attemptId,
                    req.client.id,
                    req.body
                );


            return res.status(200).json({

                success: true,

                message:
                    "Resposta guardada com sucesso.",

                answer

            });

        } catch (error) {

            console.error(error);

            return res.status(400).json({

                success: false,

                message:
                    error.message

            });

        }

    }


    // =====================================================
    // REMOVER RESPOSTA
    // =====================================================

    async removeAnswer(req, res) {

        try {

            await StudentAnswerService.removeAnswer(

                req.params.attemptId,

                req.client.id,

                req.params.examQuestionId

            );


            return res.status(200).json({

                success: true,

                message:
                    "Resposta removida com sucesso."

            });

        } catch (error) {

            console.error(error);

            return res.status(400).json({

                success: false,

                message:
                    error.message

            });

        }

    }


    // =====================================================
    // OBTER RESPOSTAS
    // =====================================================

    async findByAttempt(req, res) {

        try {

            const answers =
                await StudentAnswerService.findByAttempt(

                    req.params.attemptId,

                    req.client.id

                );


            return res.status(200).json({

                success: true,

                answers

            });

        } catch (error) {

            console.error(error);

            return res.status(400).json({

                success: false,

                message:
                    error.message

            });

        }

    }


    // =====================================================
    // SUBMETER EXAME
    // =====================================================

    async submit(req, res) {

        try {

            const result =
                await StudentAnswerService.submit(

                    req.params.attemptId,

                    req.client.id

                );


            return res.status(200).json({

                success: true,

                message:
                    "Exame submetido e corrigido com sucesso.",

                result

            });

        } catch (error) {

            console.error(error);

            return res.status(400).json({

                success: false,

                message:
                    error.message

            });

        }

    }


    // =====================================================
    // RESULTADO
    // =====================================================

    async result(req, res) {

        try {

            const result =
                await StudentAnswerService.getResult(

                    req.params.attemptId,

                    req.client.id

                );


            return res.status(200).json({

                success: true,

                result

            });

        } catch (error) {

            console.error(error);

            return res.status(400).json({

                success: false,

                message:
                    error.message

            });

        }

    }

}


export default new StudentAnswerController();

