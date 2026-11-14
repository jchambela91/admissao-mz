import AiExplanationService, {
    AiNotConfiguredError,
    AiProviderError
} from "../services/aiExplanationService.js";

import ProjectKnowledgeService
    from "../services/projectKnowledgeService.js";


class AssistantController {

    // ==================================================
    // RESPOSTA PARTILHADA
    // ==================================================
    // Todas as variantes (público, aluno, admin) usam a
    // mesma base de dados do projecto; o que muda é o que
    // entra no contexto (audience).

    async respond(req, res, audience) {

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


            const message = String(body.message || "").slice(0, 2000);


            /*
             * Contexto lido da base de dados do Admissão MZ.
             * A IA não responde "de fora": recebe universidades,
             * faculdades, cursos, disciplinas, exames e, para
             * aluno/admin, questões com alternativas.
             */
            let context = "";

            try {

                context = await ProjectKnowledgeService.buildContext({
                    message,
                    audience
                });

            } catch (error) {

                console.error(
                    "Não foi possível ler o contexto do projeto:",
                    error.message
                );
            }


            const reply =
                await AiExplanationService.chat({
                    message,
                    history,
                    context,
                    audience
                });


            return res.json({
                success: true,
                reply,
                context_used: Boolean(context)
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
    // PÚBLICO — visitante do site
    // ==================================================

    async chat(req, res) {
        return await this.respond(req, res, "public");
    }


    // ==================================================
    // ÁREA DO ALUNO — sessão de cliente
    // ==================================================

    async clientChat(req, res) {
        return await this.respond(req, res, "client");
    }


    // ==================================================
    // ÁREA ADMINISTRATIVA
    // ==================================================

    async adminChat(req, res) {
        return await this.respond(req, res, "admin");
    }


    // ==================================================
    // ADMIN — pré-visualizar o contexto enviado à IA
    // (não gasta créditos: não chama o fornecedor)
    // ==================================================

    async contextPreview(req, res) {

        try {

            const message = String(
                req.query.message || req.body?.message || ""
            ).slice(0, 500);


            const context = await ProjectKnowledgeService.buildContext({
                message,
                audience: "admin"
            });


            return res.json({
                success: true,
                characters: context.length,
                context
            });

        } catch (error) {

            return res
                .status(500)
                .json({
                    success: false,
                    message: error.message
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
