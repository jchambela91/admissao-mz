import ExtractedQuestionService from "../services/extractedQuestionService.js";


class ExtractedQuestionController {
    async show(req, res) {
        try {
            const question =
                await ExtractedQuestionService
                    .findById(
                        req.params.id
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


    async update(req, res) {
        try {
            const question =
                await ExtractedQuestionService
                    .update(
                        req.params.id,
                        req.body
                    );


            return res.json({
                success: true,
                message:
                    "Questão revista com sucesso",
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


    async approve(req, res){
        try {

            const question =
                await ExtractedQuestionService
                    .approve(
                        req.params.id
                    );


            return res.json({
                success: true,
                message:
                    "Questão aprovada e adicionada ao banco",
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


    async reject(req, res) {

        try {

            const question =
                await ExtractedQuestionService
                    .reject(
                        req.params.id
                    );


            return res.json({
                success: true,
                message:
                    "Questão rejeitada",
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

}


export default new ExtractedQuestionController();