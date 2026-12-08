import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { Client, ClientLoginCode } from "../models/index.js";
import clientAuthService from "./clientAuthService.js";
import recommendationService from "./recommendationService.js";
import emailService from "./emailService.js";
import smsService, { normalizePhone, displayPhone, greetingName } from "./smsService.js";
import whatsappService from "./whatsappService.js";

// =====================================================
// CADASTRO COM CÓDIGO DE CONFIRMAÇÃO
//
// O aluno escolhe o canal (email, SMS ou WhatsApp) e recebe um
// código de 6 dígitos. A conta fica inactiva até o código
// ser confirmado; só depois é possível entrar.
// =====================================================

const CODE_TTL_SECONDS = 10 * 60;
const RESEND_COOLDOWN_SECONDS = 30;
const MAX_ATTEMPTS = 5;

const CHANNELS = ["email", "sms", "whatsapp"];

// Confirmação de cadastro por código (email, SMS ou WhatsApp).
//
// Com REGISTER_OTP_ENABLED=false (por omissão) os canais estão
// desactivados no provedor: a conta é criada já activa e a sessão é
// devolvida, pelo que o aluno entra e escolhe a subscrição. Com
// REGISTER_OTP_ENABLED=true volta o cadastro em dois passos.
const OTP_ENABLED =
    String(process.env.REGISTER_OTP_ENABLED || "false").toLowerCase() === "true";

const fail = (message, status = 400) =>
    Object.assign(new Error(message), { status });

const hashCode = (clientId, code) =>
    crypto
        .createHmac("sha256", process.env.JWT_SECRET || "admissao-mz-register")
        .update(`${clientId}:${code}`)
        .digest("hex");

const normalizeEmail = (value) => String(value || "").trim().toLowerCase();

const maskEmail = (email) => {
    const [name, domain] = String(email || "").split("@");

    if (!domain) return email || "";

    const visible = name.slice(0, 2);

    return `${visible}${"*".repeat(Math.max(1, name.length - 2))}@${domain}`;
};

const findClient = async (identifier) => {
    const value = String(identifier || "").trim();

    if (!value) {
        throw fail("Indique o email ou o número de telemóvel.");
    }

    if (value.includes("@")) {
        return Client.findOne({ where: { email: normalizeEmail(value) } });
    }

    const national = normalizePhone(value);
    const clients = await Client.findAll();

    return clients.find((client) => {
        const digits = String(client.phone || "").replace(/\D/g, "");
        return digits === national || digits.endsWith(national);
    }) || null;
};

const sendCode = async (client, channel, code, whatsappPhone = "") => {
    if (channel === "email") {
        const result = await emailService.sendVerificationCode({
            to: client.email,
            name: client.name,
            code
        });

        // Envio real: se o SMTP não estiver configurado o
        // emailService falha com 503 e o cadastro pendente é
        // libertado (ver catch em request/resend).
        return {
            simulated: false,
            target: maskEmail(client.email),
            messageId: result.messageId
        };
    }

    if (channel === "whatsapp") {

        // O número pode ser diferente do telefone da conta.
        const delivery = await whatsappService.send(
            whatsappPhone || client.phone,
            {
                name: client.name,
                code
            }
        );

        return {
            simulated: false,
            target: delivery.to
        };
    }

    // Envio real por SMS: o código nunca é devolvido à aplicação.
    const delivery = await smsService.send(
        client.phone,
        `Ola ${greetingName(client.name)}, o seu codigo de confirmacao de cadastro e ${code}. Valido por 10 minutos.`
    );

    return {
        simulated: false,
        target: delivery.to
    };
};

const latestCode = (clientId) =>
    ClientLoginCode.findOne({
        where: { client_id: clientId, consumed_at: null },
        order: [["id", "DESC"]]
    });

class ClientRegistrationService {

    // Associa o convite de recomendação ao novo aluno, sem bloquear o
    // cadastro quando o convite é inválido.
    async acceptReferral(referral, client) {
        if (!referral || typeof referral !== "string") {
            return;
        }

        try {
            await recommendationService.acceptInvite(referral.trim(), client);
        } catch (error) {
            console.error(
                "Falha ao associar o convite de recomendação:",
                error.message
            );
        }
    }

    async request(data = {}) {
        const {
            name,
            address,
            phone,
            email,
            profession,
            password,
            referral
        } = data;

        const channel = CHANNELS.includes(String(data.channel))
            ? String(data.channel)
            : "email";

        if (!name || !address || !phone || !email || !password) {
            throw fail("Nome, morada, telefone, email e password são obrigatórios.");
        }

        if (String(password).length < 6) {
            throw fail("A password deve ter pelo menos 6 caracteres.");
        }

        const normalizedEmail = normalizeEmail(email);
        const nationalPhone = normalizePhone(phone);

        // Número que recebe o código de WhatsApp. Se o aluno não
        // indicar outro, usa o telefone da conta.
        const whatsappPhone = channel === "whatsapp"
            ? normalizePhone(data.whatsapp_phone || phone)
            : nationalPhone;

        const existingEmail = await Client.findOne({
            where: { email: normalizedEmail }
        });

        if (existingEmail) {
            throw fail("Já existe uma conta associada a este email.", 409);
        }

        const clients = await Client.findAll();

        const existingPhone = clients.find((client) => {
            const digits = String(client.phone || "").replace(/\D/g, "");
            return digits === nationalPhone || digits.endsWith(nationalPhone);
        });

        if (existingPhone) {
            throw fail("Já existe uma conta associada a este número de telemóvel.", 409);
        }

        const client = await Client.create({
            name: String(name).trim(),
            address: String(address).trim(),
            phone: String(phone).trim(),
            email: normalizedEmail,
            profession: profession ? String(profession).trim() : null,
            password: await bcrypt.hash(String(password), 10),
            // Com confirmação automática a conta nasce activa.
            status: OTP_ENABLED ? "inactive" : "active"
        });

        if (!OTP_ENABLED) {
            // Confirmação automática: não há código para enviar. A conta
            // fica activa e devolvemos a sessão, como no login.
            await this.acceptReferral(referral, client);

            return {
                ...clientAuthService.issueToken(client),
                auto_confirmed: true,
                message: "Cadastro confirmado. Sessão iniciada."
            };
        }

        const code = String(crypto.randomInt(100000, 1000000));

        const record = await ClientLoginCode.create({
            client_id: client.id,
            phone: whatsappPhone,
            channel,
            code_hash: hashCode(client.id, code),
            expires_at: new Date(Date.now() + CODE_TTL_SECONDS * 1000)
        });

        let delivery;

        try {
            delivery = await sendCode(client, channel, code, whatsappPhone);
        } catch (error) {
            // Sem entrega não há cadastro pendente: libertamos o
            // email/telefone para o aluno tentar de novo.
            await record.destroy().catch(() => {});
            await client.destroy().catch(() => {});
            throw error;
        }

        return {
            pending: true,
            channel,
            email: maskEmail(normalizedEmail),
            phone: displayPhone(nationalPhone),
            target: delivery.target,
            simulated: delivery.simulated,
            expires_in: CODE_TTL_SECONDS,
            resend_in: RESEND_COOLDOWN_SECONDS,
            message: channel === "email"
                ? `Enviámos um código de confirmação para ${delivery.target}.`
                : channel === "whatsapp"
                    ? `Enviámos um código por WhatsApp para ${delivery.target}.`
                    : `Enviámos um código por SMS para ${delivery.target}.`,
        };
    }

    async verify(identifier, code, referral = "") {
        const client = await findClient(identifier);

        if (!client) {
            throw fail("Não existe um cadastro pendente com estes dados.", 404);
        }

        if (client.status === "active") {
            throw fail("Esta conta já foi confirmada. Pode entrar.", 409);
        }

        const clean = String(code || "").replace(/\D/g, "");

        if (clean.length !== 6) {
            throw fail("Introduza o código de 6 dígitos.");
        }

        const record = await latestCode(client.id);

        if (!record) {
            throw fail("Não há nenhum código pendente. Peça um novo código.");
        }

        if (new Date(record.expires_at) <= new Date()) {
            await record.update({ consumed_at: new Date() });
            throw fail("O código expirou. Peça um novo código.");
        }

        if (record.attempts >= MAX_ATTEMPTS) {
            await record.update({ consumed_at: new Date() });
            throw fail("Demasiadas tentativas. Peça um novo código.", 429);
        }

        const expected = Buffer.from(record.code_hash, "hex");
        const received = Buffer.from(hashCode(client.id, clean), "hex");

        const valid =
            expected.length === received.length &&
            crypto.timingSafeEqual(expected, received);

        await record.update({
            attempts: record.attempts + 1,
            consumed_at: valid ? new Date() : record.consumed_at
        });

        if (!valid) {
            throw fail("Código incorreto. Verifique e tente novamente.", 401);
        }

        await client.update({ status: "active" });

        await this.acceptReferral(referral, client);

        return {
            ...clientAuthService.issueToken(client),
            message: "Cadastro confirmado. Sessão iniciada."
        };
    }

    async resend(identifier, channel, options = {}) {
        const client = await findClient(identifier);

        if (!client) {
            throw fail("Não existe um cadastro pendente com estes dados.", 404);
        }

        if (client.status === "active") {
            throw fail("Esta conta já foi confirmada. Pode entrar.", 409);
        }

        const selected = CHANNELS.includes(String(channel))
            ? String(channel)
            : "email";

        const recent = await latestCode(client.id);

        // Número que recebeu o último código (pode ser o WhatsApp
        // indicado no cadastro, diferente do telefone da conta).
        const previousPhone = recent ? recent.phone : "";

        if (recent) {
            const elapsed = (Date.now() - new Date(recent.createdAt).getTime()) / 1000;

            if (elapsed < RESEND_COOLDOWN_SECONDS) {
                throw fail(
                    `Aguarde ${Math.ceil(RESEND_COOLDOWN_SECONDS - elapsed)} segundo(s) antes de pedir outro código.`,
                    429
                );
            }

            await recent.update({ consumed_at: new Date() });
        }

        const code = String(crypto.randomInt(100000, 1000000));

        const whatsappPhone = selected === "whatsapp"
            ? normalizePhone(options.whatsapp_phone || previousPhone || client.phone)
            : normalizePhone(client.phone);

        const record = await ClientLoginCode.create({
            client_id: client.id,
            phone: whatsappPhone,
            channel: selected,
            code_hash: hashCode(client.id, code),
            expires_at: new Date(Date.now() + CODE_TTL_SECONDS * 1000)
        });

        let delivery;

        try {
            delivery = await sendCode(client, selected, code, whatsappPhone);
        } catch (error) {
            await record.destroy().catch(() => {});
            throw error;
        }

        return {
            pending: true,
            channel: selected,
            target: delivery.target,
            simulated: delivery.simulated,
            expires_in: CODE_TTL_SECONDS,
            resend_in: RESEND_COOLDOWN_SECONDS,
            message: `Enviámos um novo código para ${delivery.target}.`,
        };
    }
}

export default new ClientRegistrationService();
