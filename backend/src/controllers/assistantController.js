import AiExplanationService, {
    AiNotConfiguredError,
    AiProviderError
}
    from "../services/aiExplanationService.js";


class AssistantController {

    // ==================================================
    // PÚBLICO — chat com o assistente
    // ==================================================

    async chat(req, res) {
        try {

            const body = req.body || {};


            // Sanitiza o histórico: apenas roles known,
            // máximo 10 mensagens, textos cortados.
            const history = Array.isArray(body.history)
                ? body.history
                    .slice(-10)
                    .map(item => ({
                        role:
                            item?.role === "assistant"
                                ? "assistant"
                                : "user",

                        content:
                            String(item?.content || "")
                                .slice(0, 2000)
                    }))
                    .filter(item => item.content.trim())
                : [];


            const reply =
                await AiExplanationService.chat({
                    message: body.message,
                    history
                });


            return res.json({
                success: true,
                reply
            });

        } catch (error) {

            // Falta de configuração → 503 com instruções
            // exactas para o administrador.
            if (error instanceof AiNotConfiguredError) {
                return res
                    .status(503)
                    .json({
                        success: false,
                        code: "AI_NOT_CONFIGURED",
                        message:
                            error.message
                    });
            }


            // Erro do fornecedor → 502.
            if (error instanceof AiProviderError) {
                return res
                    .status(502)
                    .json({
                        success: false,
                        code: "AI_PROVIDER_ERROR",
                        message:
                            error.message
                    });
            }


            return res
                .status(400)
                .json({
                    success: false,
                    message:
                        error.message
                });

        }

    }


    // ==================================================
    // PÚBLICO — estado da configuração (para a UI
    // mostrar o aviso antes de o utilizador escrever)
    // ==================================================

    async status(req, res) {
        try {

            return res.json({
                success: true,
                configured:
                    AiExplanationService.isConfigured()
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


export default new AssistantController();
