// ============================================================
// SERVIÇO DE IA — EXPLICAÇÕES DE QUESTÕES + ASSISTENTE
// ============================================================
// Liga a um fornecedor compatível com a API da OpenAI,
// configurado por variáveis de ambiente no backend/.env:
//
//   AI_API_KEY   obrigatória para gerar
//   AI_BASE_URL  opcional (por omissão: api.openai.com/v1)
//   AI_MODEL     opcional (por omissão: gpt-4o-mini)
//
// Sem chave configurada NÃO inventa texto: lança um erro
// explícito (AI_NOT_CONFIGURED) que a UI mostra ao
// utilizador, dizendo exactamente o que falta.
// ============================================================

const DEFAULT_BASE_URL = "https://api.openai.com/v1";
const DEFAULT_MODEL = "gpt-4o-mini";
const TIMEOUT_MS = 30000;


export class AiNotConfiguredError extends Error {
    constructor(message) {
        super(message);
        this.name = "AiNotConfiguredError";
        this.code = "AI_NOT_CONFIGURED";
    }
}


export class AiProviderError extends Error {
    constructor(message) {
        super(message);
        this.name = "AiProviderError";
        this.code = "AI_PROVIDER_ERROR";
    }
}


class AiExplanationService {

    getConfig() {
        return {
            apiKey: (process.env.AI_API_KEY || "").trim(),
            baseUrl: (
                process.env.AI_BASE_URL || DEFAULT_BASE_URL
            ).replace(/\/+$/, ""),
            model: process.env.AI_MODEL || DEFAULT_MODEL
        };
    }


    isConfigured() {
        return Boolean(this.getConfig().apiKey);
    }


    // ----------------------------------------------
    // CHAMADA PARTILHADA AO FORNECEDOR
    // Recebe a lista de mensagens {role, content} e
    // devolve o texto da resposta.
    // ----------------------------------------------

    async complete(messages, { temperature = 0.2 } = {}) {

        const { apiKey, baseUrl, model } = this.getConfig();


        if (!apiKey) {
            throw new AiNotConfiguredError(
                "IA não configurada: defina a variável AI_API_KEY no " +
                "backend/.env (e, se necessário, AI_BASE_URL e AI_MODEL) " +
                "e reinicie o servidor do backend."
            );
        }


        let response;

        try {
            response = await fetch(
                `${baseUrl}/chat/completions`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        "Authorization": `Bearer ${apiKey}`
                    },
                    body: JSON.stringify({
                        model,
                        temperature,
                        messages
                    }),
                    signal: AbortSignal.timeout(TIMEOUT_MS)
                }
            );

        } catch (error) {

            if (
                error.name === "TimeoutError" ||
                error.name === "AbortError"
            ) {
                throw new AiProviderError(
                    "O fornecedor de IA não respondeu dentro do " +
                    "tempo limite (30s). Tente novamente."
                );
            }

            throw new AiProviderError(
                "Falha ao contactar o fornecedor de IA: " +
                (error.message || "erro desconhecido")
            );
        }


        if (!response.ok) {
            throw new AiProviderError(
                `O fornecedor de IA respondeu com erro HTTP ` +
                `${response.status}. Verifique AI_API_KEY, ` +
                `AI_BASE_URL e AI_MODEL no backend/.env.`
            );
        }


        let content = "";

        try {
            const data = await response.json();
            content = (
                data?.choices?.[0]?.message?.content || ""
            ).trim();
        } catch (error) {
            throw new AiProviderError(
                "Resposta inválida do fornecedor de IA."
            );
        }


        if (!content) {
            throw new AiProviderError(
                "O fornecedor de IA devolveu uma resposta vazia."
            );
        }

        return content;
    }


    // ----------------------------------------------
    // GERAR EXPLICAÇÃO A PARTIR DO ENUNCIADO (admin)
    // ----------------------------------------------

    async generateExplanation({
        statement,
        options = [],
        difficulty = null
    }) {

        const text = (statement || "").trim();

        if (text.length < 5) {
            throw new Error(
                "Enunciado da questão vazio — escreva o enunciado " +
                "antes de gerar a explicação."
            );
        }


        const alternatives = (options || [])
            .filter(option => option?.option_letter)
            .map(option =>
                `${option.option_letter}. ${option.option_text || ""}` +
                `${option.is_correct ? " (correcta)": ""}`
            )
            .join("\n");


        const userPrompt = [
            `Questão: ${text}`,
            alternatives
                ? `Alternativas:\n${alternatives}`
                : "",
            difficulty
                ? `Dificuldade: ${difficulty}`
                : ""
        ].filter(Boolean).join("\n\n");


        return await this.complete(
            [
                {
                    role: "system",
                    content:
                        "Explica, em português e em no máximo " +
                        "4 frases, por que a alternativa " +
                        "assinalada como correcta é a correcta, " +
                        "usando APENAS o enunciado e as " +
                        "alternativas fornecidos. Não inventes " +
                        "factos que não estejam no texto. " +
                        "Responde apenas com a explicação."
                },
                {
                    role: "user",
                    content: userPrompt
                }
            ],
            { temperature: 0.2 }
        );
    }


    // ----------------------------------------------
    // CHAT — ASSISTENTE PÚBLICO DO WEBSITE
    // ----------------------------------------------
    // history: [{role: "user"|"assistant", content}] —
    // já sanitizado pelo controller (limites de tamanho
    // e de número de mensagens aplicados aí).
    // ----------------------------------------------

    async chat({ message, history = [] }) {

        const text = (message || "").trim();

        if (text.length < 2) {
            throw new Error(
                "Escreva uma mensagem para o assistente."
            );
        }

        if (text.length > 2000) {
            throw new Error(
                "A mensagem não pode exceder 2000 caracteres."
            );
        }


        const systemPrompt =
            "Você é o Assistente ADMISSÃO MZ, um assistente " +
            "de estudos para candidatos a universidades em " +
            "Moçambique. Responda sempre em português, de " +
            "forma clara e concisa (no máximo 6 frases), " +
            "focando preparação para exames de admissão, " +
            "disciplinas, universidades e cursos. Se não " +
            "tiver certeza de um facto, diga explicitamente " +
            "que o utilizador deve confirmar na fonte " +
            "oficial. Não inventes números de contacto, " +
            "prazos nem documentos oficiais.";


        const messages = [
            { role: "system", content: systemPrompt },

            ...history.slice(-10).map(item => ({
                role:
                    item.role === "assistant"
                        ? "assistant"
                        : "user",

                content:
                    String(item.content || "").slice(0, 2000)
            })),

            { role: "user", content: text }
        ];


        return await this.complete(
            messages,
            { temperature: 0.4 }
        );
    }

}


export default new AiExplanationService();
