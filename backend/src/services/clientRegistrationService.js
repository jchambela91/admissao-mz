import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { Client, ClientLoginCode } from "../models/index.js";
import clientAuthService from "./clientAuthService.js";
import recommendationService from "./recommendationService.js";
import emailService from "./emailService.js";
import smsService, { normalizePhone, displayPhone, greetingName } from "./smsService.js";

// =====================================================
// CADASTRO COM CÓDIGO DE CONFIRMAÇÃO
//
// O aluno escolhe o canal (email ou SMS) e recebe um
// código de 6 dígitos. A conta fica inactiva até o código
// ser confirmado; só depois é possível entrar.
// =====================================================

const CODE_TTL_SECONDS = 10 * 60;
const RESEND_COOLDOWN_SECONDS = 30;
const MAX_ATTEMPTS = 5;

const CHANNELS = ["email", "sms"];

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

const sendCode = async (client, channel, code) => {
    if (channel === "email") {
        const result = await emailService.sendVerificationCode({
            to: client.email,
            name: client.name,
            code
        });

        // Sem SMTP configurado o email não sai; devolvemos o
        // código para o ambiente de desenvolvimento continuar
        // a funcionar.
        return {
            simulated: Boolean(result.skipped),
            target: maskEmail(client.email),
            dev_code: result.skipped ? code : undefined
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

    async request(data = {}) {
        const {
            name,
            address,
            phone,
            email,
            profession,
            password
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
            // Só fica activa depois de confirmar o código.
            status: "inactive"
        });

        const code = String(crypto.randomInt(100000, 1000000));

        const record = await ClientLoginCode.create({
            client_id: client.id,
            phone: nationalPhone,
            channel,
            code_hash: hashCode(client.id, code),
            expires_at: new Date(Date.now() + CODE_TTL_SECONDS * 1000)
        });

        let delivery;

        try {
            delivery = await sendCode(client, channel, code);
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
                : `Enviámos um código por SMS para ${delivery.target}.`,
            ...(delivery.dev_code ? { dev_code: delivery.dev_code } : {})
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

        if (referral && typeof referral === "string") {
            try {
                await recommendationService.acceptInvite(referral.trim(), client);
            } catch (error) {
                console.error(
                    "Falha ao associar o convite de recomendação:",
                    error.message
                );
            }
        }

        return {
            ...clientAuthService.issueToken(client),
            message: "Cadastro confirmado. Sessão iniciada."
        };
    }

    async resend(identifier, channel) {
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

        const record = await ClientLoginCode.create({
            client_id: client.id,
            phone: normalizePhone(client.phone),
            channel: selected,
            code_hash: hashCode(client.id, code),
            expires_at: new Date(Date.now() + CODE_TTL_SECONDS * 1000)
        });

        let delivery;

        try {
            delivery = await sendCode(client, selected, code);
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
            ...(delivery.dev_code ? { dev_code: delivery.dev_code } : {})
        };
    }
}

export default new ClientRegistrationService();
