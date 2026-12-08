// =====================================================
// WHATSAPP — META CLOUD API
//
// Canal alternativo para o código de confirmação do
// cadastro (/cadastro). O aluno pode indicar um número de
// WhatsApp diferente do telefone da conta.
//
// Variáveis de ambiente (backend/.env):
//   WHATSAPP_TOKEN             token do app (Meta for Developers)
//   WHATSAPP_PHONE_NUMBER_ID   ID do número no WhatsApp Business
//   WHATSAPP_TEMPLATE_NAME     nome do template aprovado (opcional)
//   WHATSAPP_TEMPLATE_LANG     idioma do template (por omissão pt_PT)
//   WHATSAPP_API_URL           (opcional; por omissão a Graph API)
//
// Fora da janela de 24 horas o WhatsApp só aceita mensagens
// de um template aprovado — daí o suporte a template. Sem
// template configurado envia texto simples (útil em testes
// com o número de teste da Meta).
//
// O envio é sempre real: sem token/ID configurados o pedido
// falha com 503, para nunca se aceitar um cadastro cujo
// código não chegou ao aluno.
// =====================================================

import { normalizePhone, displayPhone, greetingName } from "./smsService.js";

const config = () => ({
    url: (
        process.env.WHATSAPP_API_URL ||
        "https://graph.facebook.com/v21.0"
    ).trim().replace(/\/+$/, ""),
    phoneNumberId: (process.env.WHATSAPP_PHONE_NUMBER_ID || "").trim(),
    token: (process.env.WHATSAPP_TOKEN || "").trim(),
    template: (process.env.WHATSAPP_TEMPLATE_NAME || "").trim(),
    language: (process.env.WHATSAPP_TEMPLATE_LANG || "pt_PT").trim()
});

const messageText = (name, code) =>
    `Ola ${greetingName(name)}, o seu codigo de confirmacao de cadastro e ${code}. Valido por 10 minutos.`;

class WhatsappService {

    isConfigured() {
        const { phoneNumberId, token } = config();

        return Boolean(phoneNumberId && token);
    }

    // Envia o código de 6 dígitos por WhatsApp.
    async send(phone, { name = "", code }) {

        const national = normalizePhone(phone);

        const { url, phoneNumberId, token, template, language } = config();

        if (!phoneNumberId || !token) {
            throw Object.assign(
                new Error(
                    "O envio por WhatsApp ainda não está configurado. Escolha SMS ou email."
                ),
                { status: 503 }
            );
        }

        const to = `258${national}`;

        const payload = template
            ? {
                messaging_product: "whatsapp",
                to,
                type: "template",
                template: {
                    name: template,
                    language: { code: language },
                    components: [
                        {
                            type: "body",
                            parameters: [
                                { type: "text", text: String(code) }
                            ]
                        }
                    ]
                }
            }
            : {
                messaging_product: "whatsapp",
                to,
                type: "text",
                text: {
                    preview_url: false,
                    body: messageText(name, code)
                }
            };

        let response;

        try {

            response = await fetch(`${url}/${phoneNumberId}/messages`, {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(payload),
                signal: AbortSignal.timeout(15000)
            });

        } catch (error) {

            throw Object.assign(
                new Error(
                    "Não foi possível contactar o serviço de WhatsApp. Tente novamente."
                ),
                { status: 502 }
            );
        }

        const body = await response.text().catch(() => "");

        if (!response.ok) {

            console.error(
                `[WHATSAPP] Meta respondeu ${response.status}: ${body.slice(0, 500)}`
            );

            throw Object.assign(
                new Error(
                    "Não foi possível enviar o código por WhatsApp. Escolha SMS ou email."
                ),
                { status: 502 }
            );
        }

        let messageId = null;

        try {
            messageId = JSON.parse(body)?.messages?.[0]?.id || null;
        } catch {
            messageId = null;
        }

        console.log(`[WHATSAPP] enviado para ${displayPhone(national)}`);

        return {
            simulated: false,
            to: displayPhone(national),
            messageId,
            response: body.slice(0, 500)
        };
    }
}

export default new WhatsappService();
