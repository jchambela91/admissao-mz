import crypto from "node:crypto";
import { Client, PanelAccess, PanelSetting } from "../models/index.js";

const PANELS = {
    scholarships: {
        title: "Bolsas de Estudo",
        defaultAmount: 250,
        route: "ClientScholarships",
        gate: "ScholarshipsGate"
    },
    cv: {
        title: "Criação de CV",
        defaultAmount: 200,
        route: "ClientCv",
        gate: "CvGate"
    },
    solved_exams: {
        title: "Exames Resolvidos",
        defaultAmount: 170,
        route: "ClientSolvedExams",
        // Painel abre dentro da área do aluno, por isso não
        // existe página pública de entrada.
        gate: null,
        // Dias de acesso depois do pagamento confirmado.
        accessDays: 15
    }
};

const panelKeys = Object.keys(PANELS);

// Painéis com prazo: o acesso termina em expires_at.
const accessDaysFor = (panel) => Number(PANELS[panel]?.accessDays || 0);

// Sem expires_at o acesso não tem prazo (compras antigas).
const isExpired = (access) =>
    Boolean(access?.expires_at) &&
    new Date(access.expires_at).getTime() <= Date.now();

const daysLeft = (access) => {
    if (!access?.expires_at) return null;

    const remaining = new Date(access.expires_at).getTime() - Date.now();

    return remaining <= 0 ? 0 : Math.ceil(remaining / 86400000);
};

const expiryFor = (panel, from = new Date()) => {
    const days = accessDaysFor(panel);

    return days > 0
        ? new Date(from.getTime() + days * 86400000)
        : null;
};

// Carteiras móveis aceites na taxa única dos painéis.
const PROVIDERS = ["mpesa", "emola"];

const providerLabel = (provider) => (provider === "emola" ? "e-Mola" : "M-Pesa");

const formatMsisdn = (value) => {
    const digits = String(value || "").replace(/\D/g, "");
    const national = digits.startsWith("258")
        ? digits.slice(3)
        : digits.startsWith("0")
            ? digits.slice(1)
            : digits;

    if (!/^8[2-7]\d{7}$/.test(national)) {
        throw new Error("Introduza um número de telemóvel moçambicano válido, com 9 dígitos.");
    }

    return `258${national}`;
};

const displayPhone = (msisdn) => {
    const national = String(msisdn || "").replace(/^258/, "");
    if (national.length !== 9) return msisdn;
    return `+258 ${national.slice(0, 2)} ${national.slice(2, 5)} ${national.slice(5)}`;
};

const isSimulated = () => String(process.env.PANEL_PAYMENTS_SIMULATED ?? "true").toLowerCase() !== "false";

// A subscrição mensal activa dá direito ao preço reduzido da bolsa.
const hasActiveSubscription = (client) =>
    Boolean(client?.subscription_expires_at) &&
    new Date(client.subscription_expires_at).getTime() > Date.now();

const amountFor = (panel, setting, client) => {
    const standard = Number(setting.amount);
    const subscriber = Number(setting.subscriber_amount || 0);

    if (panel === "scholarships" && subscriber > 0 && hasActiveSubscription(client)) {
        return subscriber;
    }

    return standard;
};

const simulateSeconds = () => {
    const value = Number(process.env.PANEL_PAYMENTS_SIMULATE_SECONDS || 5);
    return Number.isFinite(value) ? Math.min(30, Math.max(2, Math.round(value))) : 5;
};

const accessPayload = (access) => {
    if (!access) return null;

    return {
        id: access.id,
        panel: access.panel,
        status: access.status,
        amount: Number(access.amount),
        currency: access.currency,
        provider: access.provider,
        payer_phone: access.payer_phone,
        reference: access.reference,
        proof_reference: access.proof_reference || null,
        simulated: Boolean(access.simulated),
        requested_at: access.requested_at,
        activated_at: access.activated_at,
        expires_at: access.expires_at || null,
        days_left: daysLeft(access),
        expired: isExpired(access)
    };
};

class PanelAccessService {
    async getSettings() {
        const existing = await PanelSetting.findAll();
        const byPanel = new Map(existing.map((setting) => [setting.panel, setting]));

        for (const key of panelKeys) {
            if (!byPanel.has(key)) {
                const created = await PanelSetting.create({
                    panel: key,
                    title: PANELS[key].title,
                    amount: PANELS[key].defaultAmount,
                    currency: "MZN",
                    active: true
                });
                byPanel.set(key, created);
            }
        }

        return Object.fromEntries(panelKeys.map((key) => [key, byPanel.get(key)]));
    }

    async publicConfig() {
        const settings = await this.getSettings();

        return {
            simulated: isSimulated(),
            confirm_after_seconds: simulateSeconds(),
            emola_merchant_code: (process.env.EMOLA_MERCHANT_CODE || "").trim(),
            panels: panelKeys.map((key) => ({
                key,
                title: settings[key].title,
                amount: Number(settings[key].amount),
                subscriber_amount: Number(settings[key].subscriber_amount || 0),
                currency: settings[key].currency,
                active: Boolean(settings[key].active),
                route: PANELS[key].route,
                gate: PANELS[key].gate
            })),
            providers: PROVIDERS
        };
    }

    async clientStatus(clientId) {
        const settings = await this.getSettings();
        const client = await Client.findByPk(clientId);
        const accesses = await PanelAccess.findAll({ where: { client_id: clientId } });
        const byPanel = new Map(accesses.map((access) => [access.panel, access]));

        return {
            simulated: isSimulated(),
            confirm_after_seconds: simulateSeconds(),
            emola_merchant_code: (process.env.EMOLA_MERCHANT_CODE || "").trim(),
            subscriber: hasActiveSubscription(client),
            panels: panelKeys.map((key) => {
                const access = byPanel.get(key);

                return {
                    key,
                    title: settings[key].title,
                    amount: amountFor(key, settings[key], client),
                    standard_amount: Number(settings[key].amount),
                    subscriber_amount: Number(settings[key].subscriber_amount || 0),
                    currency: settings[key].currency,
                    active: Boolean(settings[key].active),
                    has_access: access?.status === "active" && !isExpired(access),
                    status: !access
                        ? "locked"
                        : access.status === "active" && isExpired(access)
                            ? "expired"
                            : access.status,
                    access_days: accessDaysFor(key),
                    access: accessPayload(access),
                    route: PANELS[key].route,
                    gate: PANELS[key].gate
                };
            }),
            providers: PROVIDERS
        };
    }

    async requireAccess(clientId, panel) {
        if (!PANELS[panel]) {
            const error = new Error("Painel inválido.");
            error.status = 400;
            throw error;
        }

        const access = await PanelAccess.findOne({
            where: { client_id: clientId, panel, status: "active" }
        });

        if (!access) {
            const error = new Error("Este painel requer a confirmação do pagamento (M-Pesa ou e-Mola).");
            error.status = 403;
            throw error;
        }

        // Acesso vencido: o painel volta a fechar e o download é
        // recusado no servidor, mesmo que o link seja guardado.
        if (isExpired(access)) {
            const error = new Error(
                "O seu acesso aos exames resolvidos expirou. Renove o pagamento para voltar a descarregar."
            );
            error.status = 403;
            error.code = "access_expired";
            throw error;
        }

        return access;
    }

    async initiatePayment(clientId, panel, payerPhone, provider = "mpesa", proofReference = null) {
        if (!PANELS[panel]) {
        const error = new Error("Painel inválido.");
        error.status = 400;
        throw error;
    }

    provider = String(provider || "")
        .trim()
        .toLowerCase();

    if (!PROVIDERS.includes(provider)) {
        const error = new Error(
            "Método de pagamento não suportado. Use M-Pesa ou e-Mola."
        );
        error.status = 400;
        throw error;
    }

    const settings = await this.getSettings();
        const setting = settings[panel];

        if (!setting.active) {
            const error = new Error("Este painel está temporariamente indisponível.");
            error.status = 409;
            throw error;
        }

        const client = await Client.findByPk(clientId);
        if (!client) {
            const error = new Error("Aluno não encontrado.");
            error.status = 404;
            throw error;
        }

        const amount = amountFor(panel, setting, client);
        const subscriberPrice =
            panel === "scholarships" &&
            amount < Number(setting.amount) &&
            hasActiveSubscription(client);

        if (amount <= 0) {
            const error = new Error("O administrador ainda não definiu o preço deste painel.");
            error.status = 400;
            throw error;
        }

        const msisdn = formatMsisdn(payerPhone || client.phone);
        const existing = await PanelAccess.findOne({
            where: { client_id: clientId, panel }
        });

        // Só bloqueia renovação enquanto o acesso está válido;
        // depois de expirar, o aluno pode pagar outra vez.
        if (existing?.status === "active" && !isExpired(existing)) {
            const error = new Error("Já tem acesso a este painel.");
            error.status = 409;
            throw error;
        }

        // e-Mola não tem API: o aluno paga por código de comerciante e
        // envia o comprovativo. Nunca é auto-confirmado — só o admin
        // activa em /subscriptions.
        const simulated = provider === "emola" ? false : isSimulated();
        const reference = existing?.reference || `PNL-${panel === "solved_exams" ? "EX" : panel.slice(0, 2).toUpperCase()}-${Date.now().toString(36).toUpperCase()}${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
        const wallet = providerLabel(provider);
        const proof = String(proofReference || "").trim().slice(0, 150) || null;
        const merchantCode = (process.env.EMOLA_MERCHANT_CODE || "").trim();

        let access;

        if (existing) {
            await existing.update({
                reference,
                amount,
                currency: setting.currency,
                provider,
                payer_phone: msisdn,
                proof_reference: proof,
                simulated,
                requested_at: new Date(),
                status: "pending",
                activated_at: null,
                expires_at: null
            });
            access = existing;
        } else {
            access = await PanelAccess.create({
                client_id: clientId,
                panel,
                status: "pending",
                amount,
                currency: setting.currency,
                provider,
                payer_phone: msisdn,
                reference,
                proof_reference: proof,
                simulated,
                requested_at: new Date()
            });
        }

        return {
            access: accessPayload(access),
            simulated,
            confirm_after_seconds: simulateSeconds(),
            amount: Number(access.amount),
            subscriber_price: subscriberPrice,
            message: provider === "emola"
                ? `${subscriberPrice ? "Preço de subscritor aplicado. " : ""}Pague ${Number(access.amount)} MT por e-Mola${merchantCode ? ` para o código de comerciante ${merchantCode}` : ""} e envie o comprovativo. Referência ${access.reference}. O acesso abre depois da validação do admin.`
                : simulated
                    ? `${subscriberPrice ? "Preço de subscritor aplicado. " : ""}Pedido ${wallet} de ${Number(access.amount)} MT enviado para ${displayPhone(msisdn)}. Confirme na sua carteira; o acesso abre automaticamente após a confirmação.`
                    : `${subscriberPrice ? "Preço de subscritor aplicado. " : ""}Pedido ${wallet} de ${Number(access.amount)} MT registado para ${displayPhone(msisdn)}. O acesso será liberado apenas depois da confirmação do pagamento.`
        };
    }

    async confirmPayment(clientId, panel, reference) {
        const access = await PanelAccess.findOne({
            where: { client_id: clientId, panel, reference }
        });

        if (!access) {
            const error = new Error("Pedido de pagamento não encontrado.");
            error.status = 404;
            throw error;
        }

        if (access.status === "active" && !isExpired(access)) {
            return { access: accessPayload(access), already_active: true };
        }

        if (!access.simulated) {
            const error = new Error("A confirmação deste pagamento tem de vir do gateway ou da equipa de suporte. O acesso será activado após validação.");
            error.status = 409;
            throw error;
        }

        const elapsed = (Date.now() - new Date(access.requested_at).getTime()) / 1000;
        const wait = Math.max(0, Math.ceil(simulateSeconds() - elapsed));

        if (wait > 0) {
            const error = new Error(`Ainda a aguardar a confirmação do M-Pesa. Tente novamente em ${wait} segundo(s).`);
            error.status = 409;
            error.wait_seconds = wait;
            throw error;
        }

        const now = new Date();

        await access.update({
            status: "active",
            activated_at: now,
            expires_at: expiryFor(panel, now)
        });

        return {
            access: accessPayload(access),
            already_active: false,
            access_days: accessDaysFor(panel)
        };
    }

    async listAccesses() {
        const accesses = await PanelAccess.findAll({
            include: [{
                model: Client,
                as: "client",
                attributes: ["id", "name", "email", "phone"]
            }],
            order: [["id", "DESC"]]
        });

        return accesses.map((access) => ({
            ...accessPayload(access),
            client: access.client
                ? {
                    id: access.client.id,
                    name: access.client.name,
                    email: access.client.email,
                    phone: access.client.phone
                }
                : null
        }));
    }

    async confirmAccessByAdmin(id) {
        const access = await PanelAccess.findByPk(id);

        if (!access) {
            const error = new Error("Acesso não encontrado.");
            error.status = 404;
            throw error;
        }

        if (access.status !== "active" || isExpired(access)) {
            const now = new Date();

            await access.update({
                status: "active",
                activated_at: now,
                expires_at: expiryFor(access.panel, now)
            });
        }

        return accessPayload(access);
    }

    async updateSetting(panel, data) {
        if (!PANELS[panel]) {
            const error = new Error("Painel inválido.");
            error.status = 400;
            throw error;
        }

        const settings = await this.getSettings();
        const setting = settings[panel];
        const amount = Number(data?.amount);

        if (!Number.isFinite(amount) || amount <= 0) {
            const error = new Error("Defina um preço válido, maior que zero.");
            error.status = 400;
            throw error;
        }

        const subscriberAmount = Number(data?.subscriber_amount ?? setting.subscriber_amount ?? 0);

        if (!Number.isFinite(subscriberAmount) || subscriberAmount < 0) {
            const error = new Error("Defina um preço de subscritor válido (0 para desactivar).");
            error.status = 400;
            throw error;
        }

        await setting.update({
            amount,
            subscriber_amount: subscriberAmount,
            title: String(data?.title || setting.title).trim().slice(0, 120) || setting.title,
            active: data?.active === undefined ? setting.active : Boolean(data.active)
        });

        return {
            key: panel,
            title: setting.title,
            amount: Number(setting.amount),
            subscriber_amount: Number(setting.subscriber_amount),
            currency: setting.currency,
            active: Boolean(setting.active)
        };
    }
}

export default new PanelAccessService();
