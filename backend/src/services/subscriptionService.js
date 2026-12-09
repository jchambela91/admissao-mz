import { Op } from "sequelize";
import crypto from "node:crypto";
import constants from "node:constants";
import sequelize from "../config/database.js";
import {
    Account,
    Client,
    ExamAttempt,
    MpesaTransaction,
    SubscriptionPayment,
    SubscriptionPlan,
    Transaction
} from "../models/index.js";

const GRACE_DAYS = 30;
const EXPIRING_SOON_DAYS = 7;
const dayMs = 24 * 60 * 60 * 1000;
const mpesaConfig = () => ({
    baseUrl: (process.env.MPESA_BASE_URL || "").trim(),
    apiKey: (process.env.MPESA_API_KEY || "").trim(),
    publicKey: (process.env.MPESA_PUBLIC_KEY || "").trim(),
    origin: (process.env.MPESA_ORIGIN || "").trim(),
    serviceProviderCode: (process.env.MPESA_SERVICE_PROVIDER_CODE || "").trim(),
    timeoutMs: Number(process.env.MPESA_TIMEOUT_MS || 35000)
});

const mpesaReady = () => {
    const config = mpesaConfig();
    return Boolean(config.baseUrl && config.apiKey && config.publicKey && config.origin && config.serviceProviderCode);
};

// =====================================================
// REFERÊNCIAS POR TIPO DE PAGAMENTO
//
// A referência é gerada no servidor e identifica o fluxo:
//   SUB-M-AAAAMM-XXXXXX  subscrição mensal (30 dias)
//   SUB-Q-AAAAMM-XXXXXX  subscrição quinzenal (15 dias)
//
// Ao validar, o servidor lê o plano da própria linha do
// pagamento — nunca confia no tipo enviado pelo browser.
// =====================================================

const PLAN_TAGS = { monthly: "M", fortnightly: "Q" };
const PLAN_LABELS = { monthly: "mensal", fortnightly: "quinzenal" };
const PROVIDERS = ["mpesa", "emola"];

const planTag = (code) => PLAN_TAGS[code] || "M";
const planLabel = (code) => PLAN_LABELS[code] || "mensal";

const buildSubscriptionReference = (code) => {
    const period = new Date().toISOString().slice(0, 7).replace("-", "");
    return `SUB-${planTag(code)}-${period}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
};

const normalizeProvider = (value) => {
    const provider = String(value || "").trim().toLowerCase();

    if (!PROVIDERS.includes(provider)) {
        throw new Error("Método de pagamento inválido. Escolha M-Pesa ou e-Mola.");
    }

    return provider;
};
const providerLabel = (value) => (normalizeProvider(value) === "emola" ? "e-Mola" : "M-Pesa");

const normalizePhone = (value) => {
    const digits = String(value || "").replace(/\D/g, "");
    return digits.startsWith("258")
        ? digits.slice(3)
        : digits.startsWith("0")
            ? digits.slice(1)
            : digits;
};

const assertPhone = (value) => {
    const national = normalizePhone(value);

    if (!/^8[2-7]\d{7}$/.test(national)) {
        throw new Error("Introduza um número moçambicano válido, com 9 dígitos.");
    }

    return `258${national}`;
};

const formatMsisdn = (value) => {
    const digits = String(value || "").replace(/\D/g, "");
    const national = digits.startsWith("258") ? digits.slice(3) : digits.startsWith("0") ? digits.slice(1) : digits;
    if (!/^8[2-7]\d{7}$/.test(national)) {
        throw new Error("Introduza um número M-Pesa moçambicano válido, com 9 dígitos.");
    }
    return `258${national}`;
};

const mpesaPublicKeyPem = (rawKey) => {
    const key = rawKey.replace(/\\n/g, "\n").trim();
    if (key.includes("-----BEGIN PUBLIC KEY-----")) return key;
    const compact = key.replace(/\s/g, "");
    return `-----BEGIN PUBLIC KEY-----\n${compact.match(/.{1,64}/g).join("\n")}\n-----END PUBLIC KEY-----`;
};

const encryptMpesaApiKey = (apiKey, publicKey) => crypto.publicEncrypt({
    key: mpesaPublicKeyPem(publicKey),
    padding: constants.RSA_PKCS1_PADDING
}, Buffer.from(apiKey)).toString("base64");

const getC2bUrl = (baseUrl) => {
    let url;
    try { url = new URL(baseUrl); } catch { throw new Error("MPESA_BASE_URL não é uma URL válida."); }
    if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) {
        throw new Error("MPESA_BASE_URL deve ser uma URL HTTPS válida, sem credenciais ou parâmetros.");
    }
    url.pathname = "/ipg/v1x/c2bPayment/singleStage/";
    return url;
};

const subscriptionState = (client, now = new Date()) => {
    if (!client.subscription_expires_at) {
        return { status: "never_subscribed", graceEndsAt: null };
    }
    const expiresAt = new Date(client.subscription_expires_at);
    const graceEndsAt = new Date(expiresAt.getTime() + GRACE_DAYS * dayMs);
    if (expiresAt > now) {
        const daysLeft = Math.ceil((expiresAt - now) / dayMs);
        return {
            status: daysLeft <= EXPIRING_SOON_DAYS ? "expiring_soon" : "active",
            daysLeft,
            graceEndsAt
        };
    }
    return {
        status: now <= graceEndsAt ? "expired_grace" : "expired",
        daysLeft: Math.max(0, Math.ceil((graceEndsAt - now) / dayMs)),
        graceEndsAt
    };
};

class SubscriptionService {
    async getActivePlan() {
        return SubscriptionPlan.findOne({
            where: { active: true },
            order: [["duration_days", "DESC"], ["id", "ASC"]]
        });
    }

    async listPlans() {
        return SubscriptionPlan.findAll({
            where: { active: true },
            order: [["duration_days", "DESC"], ["id", "ASC"]]
        });
    }

    async findPlanByCode(code) {
        const normalized = String(code || "").trim().toLowerCase();
        const plan = await SubscriptionPlan.findOne({
            where: { code: normalized, active: true }
        });

        if (!plan) {
            throw new Error("Plano de subscrição inválido. Escolha mensal ou quinzenal.");
        }

        return plan;
    }

    async updatePlan(data) {
        const code = String(data.code || "monthly").trim().toLowerCase();

        if (!PLAN_TAGS[code]) {
            throw new Error("Plano inválido. Use 'monthly' ou 'fortnightly'.");
        }

        const amount = Number(data.amount);
        if (!Number.isFinite(amount) || amount <= 0) {
            throw new Error("Defina um preço maior que zero.");
        }

        const defaultDays = code === "fortnightly" ? 15 : 30;
        const durationDays = Number(data.duration_days || defaultDays);
        if (!Number.isInteger(durationDays) || durationDays < 1 || durationDays > 366) {
            throw new Error("A duração da subscrição deve estar entre 1 e 366 dias.");
        }

        let plan = await SubscriptionPlan.findOne({ where: { code } });

        if (!plan) {
            plan = await SubscriptionPlan.create({
                code,
                name: code === "fortnightly" ? "Subscrição quinzenal" : "Subscrição mensal",
                amount,
                currency: "MZN",
                duration_days: durationDays
            });
        } else {
            await plan.update({ amount, currency: "MZN", duration_days: durationDays });
        }

        return plan;
    }

    async getStudentSummary(clientId) {
        const client = await Client.findByPk(clientId);
        if (!client) throw new Error("Aluno não encontrado.");
        const plan = await this.getActivePlan();
        const state = subscriptionState(client);
        // Tentativas canceladas nao contam: nao gastam a primeira gratuita.
        const attempts = await ExamAttempt.count({
            where: {
                client_id: client.id,
                status: { [Op.ne]: "cancelled" }
            }
        });

        // Tentativas terminadas (submetidas ou de tempo esgotado):
        // sao estas que gastam a tentativa gratuita.
        const completedAttempts = await ExamAttempt.count({
            where: {
                client_id: client.id,
                status: { [Op.in]: ["submitted", "expired"] }
            }
        });
        const plans = await this.listPlans();
        const pendingPayment = await SubscriptionPayment.findOne({
            where: { client_id: client.id, status: "pending" },
            order: [["id", "DESC"]]
        });
        return {
            subscription: {
                status: state.status,
                started_at: client.subscription_started_at,
                expires_at: client.subscription_expires_at,
                grace_ends_at: state.graceEndsAt,
                days_left: state.daysLeft ?? null
            },
            plan,
            plans,
            pending_payment: pendingPayment,
            attempts: {
                total: attempts,
                completed: completedAttempts
            },
            payment_providers: {
                mpesa: {
                    enabled: true,
                    manual: true,
                    message: "Pague na carteira M-Pesa e envie o código do comprovativo. A subscrição activa após validação do admin."
                },
                emola: {
                    enabled: true,
                    manual: true,
                    merchant_code: (process.env.EMOLA_MERCHANT_CODE || "").trim(),
                    message: "Pague por e-Mola usando o código de comerciante e envie o código do comprovativo para validação manual."
                }
            },
            phone: client.phone,
            recent_payments: await SubscriptionPayment.findAll({
                where: { client_id: client.id },
                order: [["id", "DESC"]],
                limit: 5,
                attributes: ["id", "provider", "amount", "currency", "status", "external_reference", "provider_reference", "createdAt"]
            })
        };
    }

    async initiateMpesaPayment(clientId, payerPhone) {
        const config = mpesaConfig();
        if (!mpesaReady()) throw new Error("M-Pesa não está configurado. Verifique as variáveis no .env do backend.");
        if (!Number.isFinite(config.timeoutMs) || config.timeoutMs < 1000 || config.timeoutMs > 120000) {
            throw new Error("MPESA_TIMEOUT_MS deve estar entre 1000 e 120000 milissegundos.");
        }
        const c2bUrl = getC2bUrl(config.baseUrl);
        const authorization = `Bearer ${encryptMpesaApiKey(config.apiKey, config.publicKey)}`;

        const client = await Client.findByPk(clientId);
        if (!client) throw new Error("Aluno não encontrado.");
        const plan = await this.getActivePlan();
        if (!plan || Number(plan.amount) <= 0) throw new Error("O administrador ainda não configurou o preço da subscrição.");
        const msisdn = formatMsisdn(payerPhone || client.phone);
        const unfinishedPayment = await SubscriptionPayment.findOne({
            where: {
                client_id: client.id,
                provider: "mpesa",
                status: { [Op.in]: ["pending", "processing"] }
            },
            order: [["id", "DESC"]]
        });
        if (unfinishedPayment) {
            throw new Error(`Já existe um pagamento M-Pesa por confirmar (${unfinishedPayment.external_reference}). Consulte o estado antes de iniciar outro.`);
        }
        const externalReference = `SUB${Date.now().toString(36).toUpperCase()}${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
        const transactionReference = `S${crypto.randomBytes(8).toString("hex").toUpperCase()}`;
        const payment = await SubscriptionPayment.create({
            client_id: client.id,
            plan_id: plan.id,
            provider: "mpesa",
            amount: plan.amount,
            currency: plan.currency || "MZN",
            status: "pending",
            payer_phone: msisdn,
            external_reference: externalReference
        });

        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), config.timeoutMs);
        let response;
        let body;
        try {
            response = await fetch(c2bUrl, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": authorization,
                    "Origin": config.origin
                },
                body: JSON.stringify({
                    input_TransactionReference: transactionReference,
                    input_CustomerMSISDN: msisdn,
                    input_Amount: String(plan.amount),
                    input_ThirdPartyReference: externalReference,
                    input_ServiceProviderCode: config.serviceProviderCode
                }),
                signal: controller.signal
            });
        } catch (error) {
            // A falha de rede pode ocorrer depois de o gateway aceitar o pedido;
            // por isso, mantém pendente e exige consulta antes de nova cobrança.
            await payment.update({ status: "pending" });
            return { payment, accepted: false, pending: true, provider_message: "Não foi possível confirmar a resposta do M-Pesa. O pagamento ficou pendente; contacte o suporte antes de tentar novamente." };
        } finally {
            clearTimeout(timeout);
        }

        body = await response.json().catch(() => ({}));
        const providerReference = body.output_TransactionID || null;
        const accepted = response.ok && String(body.output_ResponseCode || "") === "INS-0" && Boolean(providerReference);
        if (!accepted) {
            const uncertainSuccess = response.ok && String(body.output_ResponseCode || "") === "INS-0";
            await payment.update({ status: uncertainSuccess ? "pending" : "failed", provider_reference: providerReference });
            return {
                payment,
                accepted: false,
                pending: uncertainSuccess,
                provider_message: uncertainSuccess
                    ? "O M-Pesa aceitou o pedido, mas não devolveu a referência da transacção. A subscrição aguarda reconciliação."
                    : body.output_ResponseDesc || "O M-Pesa recusou o pedido."
            };
        }

        await payment.update({ status: "processing", provider_reference: providerReference });
        const confirmedPayment = await this.confirmSuccessfulPayment(payment.id, providerReference);
        return {
            payment: confirmedPayment,
            accepted: true,
            activated: true,
            provider_message: body.output_ResponseDesc || "Pagamento confirmado pelo M-Pesa."
        };
    }

    async listAdminClients() {
        const clients = await Client.findAll({
            attributes: ["id", "name", "phone", "email", "status", "subscription_started_at", "subscription_expires_at", "createdAt"],
            order: [["name", "ASC"]]
        });
        const now = new Date();
        const counts = await Promise.all(clients.map(async (client) => {
            const state = subscriptionState(client, now);
            const graceAttempts = client.subscription_expires_at
                ? await ExamAttempt.count({
                    where: {
                        client_id: client.id,
                        started_at: { [Op.gte]: client.subscription_expires_at }
                    }
                })
                : 0;
            return {
                ...client.toJSON(),
                subscription_status: state.status,
                grace_ends_at: state.graceEndsAt,
                days_left: state.daysLeft ?? null,
                attempts_after_expiry: graceAttempts
            };
        }));
        const plan = await this.getActivePlan();
        const payments = await SubscriptionPayment.findAll({
            include: [
                { model: Client, as: "client", attributes: ["id", "name", "phone"] },
                { model: SubscriptionPlan, as: "plan", required: false },
                { model: MpesaTransaction, as: "mpesaTransaction", required: false }
            ],
            order: [["id", "DESC"]],
            limit: 100
        });
        return {
            plan,
            plans: await this.listPlans(),
            clients: counts,
            payments,
            payment_providers: {
                mpesa: { enabled: true, manual: true },
                emola: {
                    enabled: true,
                    manual: true,
                    merchant_code: (process.env.EMOLA_MERCHANT_CODE || "").trim()
                }
            }
        };
    }

    /**
     * Pedido de subscrição manual: o aluno escolhe o plano (mensal ou
     * quinzenal) e o método (M-Pesa/e-Mola), recebe uma referência e
     * fica pendente até o admin validar em /subscriptions.
     */
    async initiateManualPayment(clientId, payload = {}) {
        const client = await Client.findByPk(clientId);
        if (!client) throw new Error("Aluno não encontrado.");

        const plan = await this.findPlanByCode(payload.plan_code);
        const provider = normalizeProvider(payload.provider);

        const pending = await SubscriptionPayment.findOne({
            where: { client_id: client.id, status: "pending" },
            order: [["id", "DESC"]]
        });

        if (pending) {
            throw new Error(`Já existe um pedido por validar (${pending.external_reference}). Aguarde a aprovação do admin.`);
        }

        const payerPhone = assertPhone(payload.payer_phone || client.phone);
        const reference = buildSubscriptionReference(plan.code);
        const proof = String(payload.proof_reference || "").trim().slice(0, 150) || null;

        const payment = await SubscriptionPayment.create({
            client_id: client.id,
            plan_id: plan.id,
            provider,
            amount: plan.amount,
            currency: plan.currency || "MZN",
            status: "pending",
            payer_phone: payerPhone,
            external_reference: reference,
            proof_reference: proof
        });

        return {
            payment,
            reference,
            plan,
            provider,
            provider_label: providerLabel(provider),
            message: `Referência ${reference} criada. Pague ${Number(plan.amount)} MT por ${providerLabel(provider)} e aguarde a validação do admin.`
        };
    }

    /**
     * Registo manual feito pelo admin: cria o pedido e, por omissão,
     * valida-o de imediato (pagamento recebido no balcão/carteira).
     */
    async createManualPaymentForClient(clientId, payload = {}, adminId = null) {
        const result = await this.initiateManualPayment(clientId, payload);

        if (payload.activate === false) {
            return { ...result, activated: false };
        }

        const payment = await this.validatePaymentByAdmin(result.payment.id, {
            decision: "approve",
            adminId,
            providerReference: payload.proof_reference
        });

        return { ...result, payment, activated: true };
    }

    /**
     * Aprovação/rejeição manual. O plano vem da linha do pagamento,
     * por isso a referência SUB-M/SUB-Q determina a duração aplicada.
     */
async validatePaymentByAdmin(
    paymentId,
    {
        decision = "approve",
        adminId = null,
        providerReference = null
    } = {}
) {
    const payment = await SubscriptionPayment.findByPk(paymentId);

    if (!payment) {
        throw new Error("Pagamento não encontrado.");
    }

    if (payment.status === "paid") {
        return payment;
    }

    if (payment.status !== "pending") {
        throw new Error(
            "Só é possível validar ou rejeitar pagamentos pendentes."
        );
    }

    if (String(decision).toLowerCase() === "reject") {
        await payment.update({
            status: "failed",
            reviewed_by: adminId,
            reviewed_at: new Date()
        });

        return payment;
    }

    if (String(decision).toLowerCase() !== "approve") {
        throw new Error("Decisão de pagamento inválida.");
    }

    return this.applyPaidPayment(payment.id, {
        providerReference:
            providerReference ||
            payment.proof_reference ||
            payment.provider_reference ||
            null,
        adminId
    });
}

    // Chamado apenas depois de uma confirmação autenticada do provedor
    // ou de uma validação manual do admin. A chave externa única e a
    // transação SQL impedem activação duplicada.
    async confirmSuccessfulPayment(paymentId, providerReference) {
        return this.applyPaidPayment(paymentId, { providerReference });
    }
async applyPaidPayment(
    paymentId,
    {
        providerReference = null,
        adminId = null
    } = {}
) {
    const dbTransaction = await sequelize.transaction();

    try {
        const payment = await SubscriptionPayment.findByPk(paymentId, {
            transaction: dbTransaction,
            lock: dbTransaction.LOCK.UPDATE,
            include: [
                {
                    model: SubscriptionPlan,
                    as: "plan"
                }
            ]
        });

        if (!payment) {
            throw new Error("Pagamento não encontrado.");
        }

        if (payment.status === "paid") {
            await dbTransaction.commit();
            return payment;
        }

        if (!["pending", "processing"].includes(payment.status)) {
            throw new Error(
                "Este pagamento não pode ser confirmado no estado actual."
            );
        }

        if (!payment.plan) {
            throw new Error("O plano deste pagamento já não existe.");
        }

        const client = await Client.findByPk(payment.client_id, {
            transaction: dbTransaction,
            lock: dbTransaction.LOCK.UPDATE
        });

        if (!client) {
            throw new Error(
                "Aluno associado ao pagamento não encontrado."
            );
        }

        const accountName =
            payment.provider === "mpesa" ? "M-Pesa" : "e-Mola";

        let account = await Account.findOne({
            where: { name: accountName },
            transaction: dbTransaction,
            lock: dbTransaction.LOCK.UPDATE
        });

        if (!account) {
            account = await Account.create(
                {
                    name: accountName,
                    balance: 0
                },
                {
                    transaction: dbTransaction
                }
            );
        }

        const now = new Date();
        const newBalance =
            Number(account.balance) + Number(payment.amount);

        await Transaction.create(
            {
                description: `Subscrição ${planLabel(payment.plan.code)} de ${client.name} (${payment.external_reference})`,
                incomes: payment.amount,
                expenses: 0,
                balance: newBalance,
                account_id: account.id,
                client_id: client.id,
                user_id: null,
                subscription_payment_id: payment.id
            },
            {
                transaction: dbTransaction
            }
        );

        if (payment.provider === "mpesa" && providerReference) {
            const paymentMonth = new Date(
                now.getTime() + 2 * 60 * 60 * 1000
            )
                .toISOString()
                .slice(0, 7);

            await MpesaTransaction.create(
                {
                    client_id: client.id,
                    subscription_payment_id: payment.id,
                    transaction_reference: providerReference,
                    third_party_reference: payment.external_reference,
                    amount: payment.amount,
                    payment_month: paymentMonth,
                    confirmed_at: now
                },
                {
                    transaction: dbTransaction
                }
            );
        }

        await account.update(
            {
                balance: newBalance
            },
            {
                transaction: dbTransaction
            }
        );

        const currentExpiry = client.subscription_expires_at
            ? new Date(client.subscription_expires_at)
            : now;

        const base = currentExpiry > now ? currentExpiry : now;

        const nextExpiry = new Date(
            base.getTime() +
            Number(payment.plan.duration_days) * dayMs
        );

        await client.update(
            {
                subscription_started_at:
                    client.subscription_started_at || now,
                subscription_expires_at: nextExpiry
            },
            {
                transaction: dbTransaction
            }
        );

        await payment.update(
            {
                status: "paid",
                provider_reference:
                    providerReference ||
                    payment.provider_reference ||
                    null,
                reviewed_by:
                    adminId ?? payment.reviewed_by ?? null,
                reviewed_at: adminId
                    ? now
                    : payment.reviewed_at,
                confirmed_at: now
            },
            {
                transaction: dbTransaction
            }
        );

        await dbTransaction.commit();

        return payment;
    } catch (error) {
        await dbTransaction.rollback();
        throw error;
    }
}
}

export { subscriptionState, GRACE_DAYS };
export default new SubscriptionService();
