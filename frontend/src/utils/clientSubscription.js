import api from "../services/api.js";

/*
 * Estado da subscrição do aluno, partilhado pelo guard do router.
 *
 * O servidor continua a ser a autoridade: isto só evita mostrar o
 * painel de estudos a quem ainda não tem a subscrição validada.
 * O cache curto evita um pedido por cada navegação.
 */

const CACHE_TTL_MS = 15000;

let cached = null;

export const clearSubscriptionCache = () => {
    cached = null;
};

export const hasStudyAccess = (status) =>
    status === "active" || status === "expiring_soon";

export const getSubscriptionSnapshot = async (force = false) => {
    if (!force && cached && Date.now() - cached.at < CACHE_TTL_MS) {
        return cached.data;
    }

    const response = await api.get("/subscriptions/me");

    cached = { at: Date.now(), data: response.data };

    return cached.data;
};
