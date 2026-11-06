import recommendationService from "../services/recommendationService.js";

class RecommendationController {

    async list(req, res){
        try {
            const recommendations = await recommendationService.listForClient(req.client.id);
            return res.status(200).json({
                recommendations
            });

        } catch (error) {
            console.error(error);
            return res.status(error.status || 500).json({
                message:
                    error.status
                        ? error.message
                        : "Erro ao obter as recomendações."
            });
        }
    }

    async create(req, res){
        try {
            const result = await recommendationService.create(
                req.client.id,
                req.body
            );
            return res.status(201).json({
                message: result.email_sent
                    ? "Recomendação criada e convite enviado por email."
                    : "Recomendação criada. Partilhe o link de cadastro.",
                ...result
            });

        } catch (error) {

            console.error(error);

            return res.status(error.status || 400).json({
                message: error.message
            });
        }
    }

    async invite(req, res) {

        try {

            const invitation =
                await recommendationService.resolveInvite(req.params.token);

            return res.status(200).json(invitation);

        } catch (error) {

            return res.status(error.status || 400).json({
                message: error.message
            });
        }
    }
}

export default new RecommendationController();
