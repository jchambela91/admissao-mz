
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

                auto_cancelled: answer.attempt_cancelled === true,

                message: answer.message || "Resposta guardada com sucesso.",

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
    // EXPLICAÇÃO DA RESPOSTA COM IA
    // =====================================================

    async explain(req, res) {

        try {

            const result =
                await StudentAnswerService.explainQuestion(
                    req.params.attemptId,
                    req.client.id,
                    req.params.examQuestionId
                );


            return res.status(200).json({

                success: true,

                explanation: result.explanation,

                cached: result.cached

            });

        } catch (error) {

            console.error(error);


            // IA não configurada → 503 com instruções
            // para o administrador do sistema.
            const status =
                error.code === "AI_NOT_CONFIGURED"
                    ? 503
                    : error.code === "AI_PROVIDER_ERROR"
                        ? 502
                        : 400;


            return res.status(status).json({

                success: false,

                code: error.code || "AI_ERROR",

                message:
                    error.message

            });

        }

    }


    // =====================================================
    // PERGUNTAR À IA SOBRE A QUESTÃO
    // =====================================================

    async ask(req, res) {

        try {

            const body = req.body || {};


            // Sanitiza o histórico: apenas roles conhecidos,
            // no máximo 6 mensagens, textos cortados.
            const history = Array.isArray(body.history)
                ? body.history
                    .slice(-6)
                    .map(item => ({
                        role:
                            item?.role === "assistant"
                                ? "assistant"
                                : "user",

                        content:
                            String(item?.content || "")
                                .slice(0, 800)
                    }))
                    .filter(item => item.content.trim())
                : [];


            const result =
                await StudentAnswerService.askQuestion(
                    req.params.attemptId,
                    req.client.id,
                    req.params.examQuestionId,
                    {
                        message: body.message,
                        history
                    }
                );


            return res.status(200).json({

                success: true,

                answer: result.answer

            });

        } catch (error) {

            console.error(error);


            const status =
                error.code === "AI_NOT_CONFIGURED"
                    ? 503
                    : error.code === "AI_PROVIDER_ERROR"
                        ? 502
                        : 400;


            return res.status(status).json({

                success: false,

                code: error.code || "AI_ERROR",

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

