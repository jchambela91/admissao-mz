// =====================================================
// SMS — BULKSMS MOÇAMBIQUE (bulksms.co.mz)
//
// Gateway usado para os códigos de confirmação do
// cadastro (e para o login por telemóvel). A conta é
// autenticada com uma API key e um sender ID aprovado.
//
// Variáveis de ambiente:
//   BULKSMS_API_URL    (opcional; por omissão https://api.bulksms.co.mz/v1/sms)
//   BULKSMS_API_KEY    (obrigatória)
//   BULKSMS_SENDER_ID  (opcional; por omissão "ADMISSAO MZ")
//
// O envio é sempre real: já não existe modo simulado. Sem
// API key configurada o pedido falha com 503, para nunca se
// aceitar um cadastro cujo código não chegou ao aluno.
// =====================================================

const config = () => ({
    url: (
        process.env.BULKSMS_API_URL ||
        "https://api.bulksms.co.mz/v1/sms"
    ).trim(),
    key: (process.env.BULKSMS_API_KEY || "").trim(),
    sender: (process.env.BULKSMS_SENDER_ID || "ADMISSAO MZ").trim()
});

const normalizePhone = (value) => {
    const digits = String(value || "").replace(/\D/g, "");
    const national = digits.startsWith("258")
        ? digits.slice(3)
        : digits.startsWith("0")
            ? digits.slice(1)
            : digits;

    if (!/^8[2-7]\d{7}$/.test(national)) {
        throw Object.assign(
            new Error("Introduza um número de telemóvel moçambicano válido, com 9 dígitos."),
            { status: 400 }
        );
    }

    return national;
};

const displayPhone = (national) =>
    `+258 ${national.slice(0, 2)} ${national.slice(2, 5)} ${national.slice(5)}`;

// Primeiro nome do aluno, para a saudacao das mensagens ("Ola Jonas, ...").
const greetingName = (name) => {
    const first = String(name || "").trim().split(/\s+/)[0];

    if (!first) {
        return "estudante";
    }

    return first.charAt(0).toUpperCase() + first.slice(1);
};

class SmsService {

    // Mantido por compatibilidade; o envio nunca é simulado.
    isSimulated() {
        return false;
    }

    isConfigured() {
        const { url, key } = config();

        return Boolean(url && key);
    }

    async send(phone, message) {
        const national = normalizePhone(phone);
        const { url, key, sender } = config();

        if (!key) {
            throw Object.assign(
                new Error("O envio de SMS ainda não está configurado. Contacte o suporte."),
                { status: 503 }
            );
        }

        let response;

        try {
            response = await fetch(url, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "x-api-key": key,
                    "Idempotency-Key": `admissao-${Date.now()}-${national}`
                },
                body: JSON.stringify({
                    to: `+258${national}`,
                    sender,
                    body: message
                })
            });
        } catch (error) {
            throw Object.assign(
                new Error("Não foi possível contactar o serviço de SMS. Tente novamente."),
                { status: 502 }
            );
        }

        const body = await response.text().catch(() => "");

        if (!response.ok) {
            console.error(
                `[SMS] BulkSMS respondeu ${response.status}: ${body.slice(0, 500)}`
            );

            throw Object.assign(
                new Error("Não foi possível enviar o SMS de confirmação. Tente novamente."),
                { status: 502 }
            );
        }

        console.log(`[SMS] enviado para ${displayPhone(national)}`);

        return {
            simulated: false,
            to: displayPhone(national),
            response: body.slice(0, 500)
        };
    }

    // Código de confirmação genérico (usado como fallback).
    async sendCode(phone, code, name = "") {
        return this.send(
            phone,
            `Ola ${greetingName(name)}, o seu codigo de confirmacao e ${code}. Valido por 10 minutos.`
        );
    }
}

export { normalizePhone, displayPhone, greetingName };
export default new SmsService();
