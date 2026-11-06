import crypto from "node:crypto";
import { Client, ClientLoginCode } from "../models/index.js";
import clientAuthService from "./clientAuthService.js";

const CODE_TTL_SECONDS = 5 * 60;
const RESEND_COOLDOWN_SECONDS = 30;
const MAX_ATTEMPTS = 5;

const simulated = () =>
    String(process.env.CLIENT_OTP_SIMULATED ?? "true").toLowerCase() !== "false";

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

const hashCode = (clientId, code) =>
    crypto
        .createHmac("sha256", process.env.JWT_SECRET || "admissao-mz-otp")
        .update(`${clientId}:${code}`)
        .digest("hex");

const findClient = async (identifier) => {
    const value = String(identifier || "").trim();

    if (!value) {
        throw Object.assign(new Error("Indique o email ou o número de telemóvel."), { status: 400 });
    }

    if (value.includes("@")) {
        return Client.findOne({ where: { email: value.toLowerCase() } });
    }

    const national = normalizePhone(value);

    // O telefone pode estar guardado com espaços, +258 ou 0 inicial.
    // Comparamos os dígitos para aceitar todas as formas.
    const clients = await Client.findAll({
        attributes: ["id", "phone", "email", "name", "status", "password", "address", "profession", "createdAt", "updatedAt"]
    });

    return clients.find((client) => {
        const digits = String(client.phone || "").replace(/\D/g, "");
        return digits === national || digits.endsWith(national);
    }) || null;
};

/**
 * Envia o SMS. Enquanto a operadora não estiver ligada, o modo simulado
 * devolve o código à aplicação para os testes; com CLIENT_OTP_SIMULATED=false
 * é obrigatório configurar SMS_WEBHOOK_URL.
 */
const sendSms = async (phone, code) => {
    if (simulated()) {
        console.log(`[OTP simulado] ${displayPhone(phone)} -> ${code}`);
        return { simulated: true };
    }

    const url = (process.env.SMS_WEBHOOK_URL || "").trim();

    if (!url) {
        throw Object.assign(
            new Error("O envio de SMS ainda não está configurado. Contacte o suporte."),
            { status: 503 }
        );
    }

    const response = await fetch(url, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            ...(process.env.SMS_WEBHOOK_TOKEN
                ? { Authorization: `Bearer ${process.env.SMS_WEBHOOK_TOKEN}` }
                : {})
        },
        body: JSON.stringify({
            to: `258${phone}`,
            message: `ADMISSAO MZ: o seu codigo de entrada e ${code}. Valido por 5 minutos.`,
            code
        })
    });

    if (!response.ok) {
        throw Object.assign(
            new Error("Não foi possível enviar o SMS de confirmação. Tente novamente."),
            { status: 502 }
        );
    }

    return { simulated: false };
};

class ClientOtpService {
    async requestCode(identifier) {
        const client = await findClient(identifier);

        if (!client) {
            throw Object.assign(new Error("Não existe uma conta com estes dados."), { status: 404 });
        }

        if (client.status !== "active") {
            throw Object.assign(
                new Error("A sua conta está desativada. Contacte o administrador."),
                { status: 403 }
            );
        }

        const phone = normalizePhone(client.phone);

        const recent = await ClientLoginCode.findOne({
            where: { client_id: client.id, consumed_at: null },
            order: [["id", "DESC"]]
        });

        if (recent) {
            const elapsed = (Date.now() - new Date(recent.createdAt).getTime()) / 1000;

            if (elapsed < RESEND_COOLDOWN_SECONDS) {
                throw Object.assign(
                    new Error(`Aguarde ${Math.ceil(RESEND_COOLDOWN_SECONDS - elapsed)} segundo(s) antes de pedir outro código.`),
                    { status: 429 }
                );
            }

            await recent.update({ consumed_at: new Date() });
        }

        const code = String(crypto.randomInt(100000, 1000000));
        const expiresAt = new Date(Date.now() + CODE_TTL_SECONDS * 1000);

        await ClientLoginCode.create({
            client_id: client.id,
            phone,
            code_hash: hashCode(client.id, code),
            expires_at: expiresAt
        });

        const delivery = await sendSms(phone, code);

        return {
            success: true,
            simulated: delivery.simulated,
            phone: displayPhone(phone),
            expires_in: CODE_TTL_SECONDS,
            resend_in: RESEND_COOLDOWN_SECONDS,
            message: delivery.simulated
                ? `Modo de teste: o código para ${displayPhone(phone)} é ${code}.`
                : `Enviámos um código por SMS para ${displayPhone(phone)}.`,
            ...(delivery.simulated ? { dev_code: code } : {})
        };
    }

    async verifyCode(identifier, code) {
        const client = await findClient(identifier);

        if (!client) {
            throw Object.assign(new Error("Não existe uma conta com estes dados."), { status: 404 });
        }

        if (client.status !== "active") {
            throw Object.assign(
                new Error("A sua conta está desativada. Contacte o administrador."),
                { status: 403 }
            );
        }

        const clean = String(code || "").replace(/\D/g, "");

        if (clean.length !== 6) {
            throw Object.assign(new Error("Introduza o código de 6 dígitos."), { status: 400 });
        }

        const record = await ClientLoginCode.findOne({
            where: { client_id: client.id, consumed_at: null },
            order: [["id", "DESC"]]
        });

        if (!record) {
            throw Object.assign(
                new Error("Não há nenhum código pendente. Peça um novo código."),
                { status: 400 }
            );
        }

        if (new Date(record.expires_at) <= new Date()) {
            await record.update({ consumed_at: new Date() });
            throw Object.assign(new Error("O código expirou. Peça um novo código."), { status: 400 });
        }

        if (record.attempts >= MAX_ATTEMPTS) {
            await record.update({ consumed_at: new Date() });
            throw Object.assign(
                new Error("Demasiadas tentativas. Peça um novo código."),
                { status: 429 }
            );
        }

        const expected = Buffer.from(record.code_hash, "hex");
        const received = Buffer.from(hashCode(client.id, clean), "hex");
        const valid = expected.length === received.length && crypto.timingSafeEqual(expected, received);

        await record.update({
            attempts: record.attempts + 1,
            consumed_at: valid ? new Date() : record.consumed_at
        });

        if (!valid) {
            throw Object.assign(new Error("Código incorreto. Verifique e tente novamente."), { status: 401 });
        }

        return {
            ...clientAuthService.issueToken(client),
            message: "Código confirmado. Sessão iniciada."
        };
    }
}

export { normalizePhone, displayPhone };
export default new ClientOtpService();
