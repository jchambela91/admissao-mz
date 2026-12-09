import ExamAttemptService
    from "../services/examAttemptService.js";


class ExamAttemptController {


    // =====================================================
    // START EXAM
    // =====================================================

    async start(req, res) {

        try {

            const attempt =
                await ExamAttemptService.start(

                    req.params.examId,

                    req.client.id

                );


            return res
                .status(201)
                .json({

                    success: true,

                    message:
                        "Exame iniciado com sucesso",

                    attempt

                });


        } catch (error) {

            console.error(error);

            return res
                .status(error.statusCode || 400)
                .json({

                    success: false,

                    code: error.code || null,

                    message:
                        error.message

                });

        }

    }


    // =====================================================
    // CANCEL ATTEMPT
    // =====================================================

    async cancel(req, res) {

        try {

            const attempt =
                await ExamAttemptService.cancel(

                    req.params.id,

                    req.client.id

                );


            return res.json({

                success: true,

                message:
                    "Exame cancelado com sucesso.",

                attempt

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


    // =====================================================
    // SHOW ATTEMPT
    // =====================================================

    async show(req, res) {

        try {

            const attempt =
                await ExamAttemptService.findById(

                    req.params.id,

                    req.client.id

                );


            return res.json({

                success: true,

                attempt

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


    // =====================================================
    // QUESTIONS
    // =====================================================

    async questions(req, res) {

        try {

            const questions =
                await ExamAttemptService.getQuestions(

                    req.params.id,

                    req.client.id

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


    // =====================================================
    // MY ATTEMPTS
    // =====================================================

    async myAttempts(req, res) {

        try {

            const attempts =
                await ExamAttemptService.findByClient(

                    req.client.id

                );


            return res.json({

                success: true,

                attempts

            });


        } catch (error) {

            console.error(error);

            return res
                .status(500)
                .json({

                    success: false,

                    message:
                        error.message

                });

        }

    }


    // =====================================================
    // ADMIN
    // =====================================================

    async index(req, res) {

        try {

            const attempts =
                await ExamAttemptService.findAll();


            return res.json({

                success: true,

                attempts

            });


        } catch (error) {

            return res
                .status(500)
                .json({

                    success: false,

                    message:
                        error.message

                });

        }

    }

}


export default new ExamAttemptController();

