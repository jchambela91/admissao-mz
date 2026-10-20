import QuestionService  from "../services/questionService.js";
import AiExplanationService from "../services/aiExplanationService.js";


class QuestionController {
    async create(req, res) {

        try {
            const question =
                await QuestionService.create(
                    req.body
                );
            return res
                .status(201)
                .json({
                    success: true,
                    message:
                        "Questão criada com sucesso",
                    question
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


    async index(req, res) {

        try {

            const questions =
                await QuestionService.findAll();


            return res.json({
                success: true,
                questions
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


    async show(req, res) {

        try {

            const question =
                await QuestionService.findById(
                    req.params.id,

                    // O administrador precisa de ver is_correct
                    // para conseguir editar; outros papéis não.
                    req.user?.role_id === 1
                );


            return res.json({
                success: true,
                question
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


    // ----------------------------------------------
    // GERAR EXPLICAÇÃO COM IA (admin)
    // ----------------------------------------------
    async explain(req, res) {

        try {

            const {
                statement,
                options,
                difficulty
            } = req.body || {};

            const explanation =
                await AiExplanationService.generateExplanation({
                    statement,
                    options,
                    difficulty
                });

            return res.json({
                success: true,
                explanation
            });

        } catch (error) {

            const status =
                error.code === "AI_NOT_CONFIGURED"
                    ? 503
                    : error.code === "AI_PROVIDER_ERROR"
                        ? 502
                        : 400;

            return res
                .status(status)
                .json({
                    success: false,
                    code: error.code || "AI_ERROR",
                    message: error.message
                });

        }

    }


    async byTopic(req, res) {

        try {

            const questions =
                await QuestionService
                    .findByTopic(
                        req.params.topicId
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

            const question =
                await QuestionService.update(
                    req.params.id,
                    req.body
                );


            return res.json({
                success: true,
                message:
                    "Questão atualizada com sucesso",
                question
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


    async delete(req, res) {

        try {

            const result =
                await QuestionService.delete(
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


export default new QuestionController();