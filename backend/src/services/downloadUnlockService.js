import crypto from "node:crypto";
import { Client, DownloadUnlock, Exam, University, Subject } from "../models/index.js";

/*
 * Preços por grupo desbloqueado. A subscrição do painel (350 MT/30
 * dias ou 170 MT/15 dias) dá acesso à página; cada grupo é pago à
 * parte e só abre depois da validação do admin.
 */
export const UNLOCK_PRICES = {
    solved_exams: 185,
    frequent_questions: 35
};

const SCOPES = Object.keys(UNLOCK_PRICES);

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

const isActive = (date) =>
    Boolean(date) && new Date(date).getTime() > Date.now();

const isUsable = (unlock) =>
    unlock?.status === "approved" &&
    (!unlock.expires_at || new Date(unlock.expires_at).getTime() > Date.now());

// Mesma regra do frontend: disciplina sem o sufixo romano ("Física-II"
// -> "física") + universidade.
const baseDiscipline = (name) =>
    String(name || "Exame")
        .replace(/\s*[-–]\s*(I|II|III|IV|V|VI)$/i, "")
        .trim() || "Exame";

class DownloadUnlockService {

    // Chave do grupo a que um exame pertence, calculada no servidor
    // para o cliente não poder pedir o download de outro grupo.
    async groupKeyForExam(examId) {
        const exam = await Exam.findByPk(examId, {
            include: [
                { model: University, as: "university", attributes: ["id"] },
                { model: Subject, as: "subject", attributes: ["name"] }
            ]
        });

        if (!exam) return null;

        const universityId = exam.university?.id || exam.university_id || 0;

        return `${universityId}-${baseDiscipline(exam.subject?.name).toLowerCase()}`;
    }

    async request(clientId, data = {}) {

        const scope = String(data.scope || "solved_exams");

        if (!SCOPES.includes(scope)) {
            throw new Error("Tipo de download inválido.");
        }

        const groupKey = String(data.group_key || "").trim();
        const groupLabel = String(data.group_label || "").trim();

        if (!groupKey) {
            throw new Error("Indique o grupo que quer desbloquear.");
        }

        const client = await Client.findByPk(clientId);

        if (!client) {
            throw new Error("Cliente não encontrado.");
        }

        if (!isActive(client.subscription_expires_at)) {
            throw new Error(
                "A sua subscrição não está activa. Renove para desbloquear downloads."
            );
        }

        const already = await this.hasAccess(clientId, scope, groupKey);

        if (already) {
            throw new Error("Este grupo já está desbloqueado.");
        }

        const existing = await DownloadUnlock.findOne({
            where: {
                client_id: clientId,
                scope,
                group_key: groupKey,
                status: "pending"
            }
        });

        // Um pedido pendente devolve-se tal e qual: evita referências
        // duplicadas quando o aluno clica duas vezes.
        if (existing) {
            return existing;
        }

        const examIds = Array.isArray(data.exam_ids)
            ? data.exam_ids.map(Number).filter((id) => Number.isInteger(id) && id > 0)
            : [];

        return await DownloadUnlock.create({
            client_id: clientId,
            scope,
            group_key: groupKey,
            group_label: groupLabel || groupKey,
            exam_ids: examIds.length ? JSON.stringify(examIds) : null,
            amount: UNLOCK_PRICES[scope],
            currency: "MZN",
            provider: data.provider === "emola" ? "emola" : "mpesa",
            payer_phone: formatMsisdn(data.phone || client.phone),
            reference: `DL-${crypto.randomBytes(4).toString("hex").toUpperCase()}`,
            status: "pending",
            requested_at: new Date()
        });
    }

    async listForClient(clientId) {
        const unlocks = await DownloadUnlock.findAll({
            where: { client_id: clientId },
            order: [["id", "DESC"]]
        });

        return unlocks.map((unlock) => this.payload(unlock));
    }

    async accessForClient(clientId) {
        const unlocks = await DownloadUnlock.findAll({
            where: { client_id: clientId, status: "approved" }
        });

        return unlocks
            .filter(isUsable)
            .map((unlock) => ({
                scope: unlock.scope,
                group_key: unlock.group_key,
                group_label: unlock.group_label,
                expires_at: unlock.expires_at
            }));
    }

    async hasAccess(clientId, scope, groupKey) {
        const unlock = await DownloadUnlock.findOne({
            where: {
                client_id: clientId,
                scope,
                group_key: groupKey,
                status: "approved"
            },
            order: [["id", "DESC"]]
        });

        return isUsable(unlock);
    }

    // Usado pelos endpoints de download: sem desbloqueio aprovado não
    // sai ficheiro nenhum.
    async requireAccess(clientId, scope, groupKey) {
        if (!(await this.hasAccess(clientId, scope, groupKey))) {
            const error = new Error(
                "Desbloqueie este grupo de exames para poder descarregar."
            );
            error.status = 403;
            throw error;
        }

        return true;
    }

    async listAll() {
        const unlocks = await DownloadUnlock.findAll({
            order: [["status", "ASC"], ["id", "DESC"]],
            include: [{ model: Client, as: "client", attributes: ["id", "name", "email", "phone", "subscription_expires_at"] }]
        });

        return unlocks.map((unlock) => ({
            ...this.payload(unlock),
            client: unlock.client
                ? {
                    id: unlock.client.id,
                    name: unlock.client.name,
                    email: unlock.client.email,
                    phone: unlock.client.phone,
                    subscription_expires_at: unlock.client.subscription_expires_at
                }
                : null
        }));
    }

    async decide(id, approve, adminId) {
        const unlock = await DownloadUnlock.findByPk(id, {
            include: [{ model: Client, as: "client" }]
        });

        if (!unlock) {
            throw new Error("Pedido não encontrado.");
        }

        if (unlock.status !== "pending") {
            throw new Error("Este pedido já foi decidido.");
        }

        if (!approve) {
            await unlock.update({ status: "rejected", approved_by: adminId });
            return this.payload(unlock);
        }

        if (!isActive(unlock.client?.subscription_expires_at)) {
            throw new Error(
                "O aluno não tem subscrição activa. O desbloqueio só pode ser validado com a subscrição válida."
            );
        }

        await unlock.update({
            status: "approved",
            approved_at: new Date(),
            approved_by: adminId,
            // O acesso termina com a subscrição do aluno.
            expires_at: unlock.client.subscription_expires_at
        });

        return this.payload(unlock);
    }

    payload(unlock) {
        return {
            id: unlock.id,
            scope: unlock.scope,
            group_key: unlock.group_key,
            group_label: unlock.group_label,
            amount: Number(unlock.amount),
            currency: unlock.currency,
            provider: unlock.provider,
            payer_phone: unlock.payer_phone,
            reference: unlock.reference,
            status: unlock.status,
            requested_at: unlock.requested_at,
            approved_at: unlock.approved_at,
            expires_at: unlock.expires_at,
            active: isUsable(unlock)
        };
    }
}

export default new DownloadUnlockService();
