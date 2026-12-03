import axios from "axios";
import { expireAdminSession } from "../utils/adminSession.js";

const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL
});

const isStudyMaterialClientRoute = (url) =>
    url.includes("/study-material/subject/") ||
    /\/study-material\/[^/]+\/(open|file)(\?|$)/.test(url);

/*
 * Pedidos de desbloqueio de downloads: a MESMA rota serve o aluno e
 * o admin, por isso o token depende do método:
 *   POST /download-unlocks        -> aluno (criar pedido)
 *   GET  /download-unlocks/my     -> aluno (os meus pedidos)
 *   GET  /download-unlocks        -> admin (lista para validar)
 *   POST /download-unlocks/:id/decide -> admin
 * Sem esta distinção o browser enviava o token de admin e o backend
 * respondia "Token inválido para cliente."
 */
const isClientUnlockRoute = (url, method) => {
    const verb = String(method || "get").toLowerCase();

    if (url.includes("/download-unlocks/my")) return true;
    if (url.includes("/download-unlocks/") && url.includes("/decide")) return false;

    const isRoot = /(^|\/)(api\/)?download-unlocks\/?(\?|$)/.test(url);

    return isRoot && verb === "post";
};

const isClientApiRoute = (url, method) => {
    const clientRoutes = [
        "/client-auth",
        "/exam-attempts",
        "/student-answers",
        "/client/exams",
        "/exams/published",
        "/exams/subject",
        "/exams/solved",
        "/subscriptions/me",
        "/assistant/chat/client",
        "/panels/me",
        "/frequent-packs",
        "/cv/me",
        "/scholarships/me"
    ];

    return clientRoutes.some((route) => url.includes(route)) ||
        /\/exams\/[^/?]+\/document(?:\?|$)/.test(url) ||
        /\/exams\/[^/?]+\/solved-document(?:\?|$)/.test(url) ||
        /\/panels\/[^/]+\/payments(?:\/|\?|$)/.test(url) ||
        /\/scholarships\/[^/]+\/apply(?:\?|$)/.test(url) ||
        isClientUnlockRoute(url, method) ||
        isStudyMaterialClientRoute(url);
};


// ============================================================
// INTERCEPTOR DE AUTENTICAÇÃO
// ============================================================

api.interceptors.request.use(
    (config) => {

        const url = config.url || "";

        // ====================================================
        // ROTAS EXCLUSIVAS DO CLIENTE / ESTUDANTE
        // ====================================================

        const isClientRoute = isClientApiRoute(url, config.method);


        // ====================================================
        // ESCOLHER O TOKEN CORRETO
        // ====================================================

        let token = null;

        if (isClientRoute) {

            // Rotas do estudante
            token = localStorage.getItem("client_token");

        } else {

            // Rotas administrativas
            token = localStorage.getItem("token");

        }


        // ====================================================
        // ADICIONAR TOKEN
        // ====================================================

        if (token) {

            config.headers = config.headers || {};

            config.headers.Authorization =
                `Bearer ${token}`;

        }


        return config;

    },

    (error) => {

        return Promise.reject(error);

    }
);


// ============================================================
// INTERCEPTOR DE RESPOSTA
// ============================================================

api.interceptors.response.use(

    (response) => {

        return response;

    },

    (error) => {

        if (error.response?.status === 401) {

            const url = error.config?.url || "";

            // ================================================
            // SE FOR ROTA DO CLIENTE
            //
            // Tem de casar com as rotas que enviam o token de
            // ESTUDANTE no request (lista acima), senão um
            // token expirado não limpa a sessão e o aluno fica
            // "preso" com a UI ainda a parecer autenticada.
            // ================================================

            const isClientRoute = isClientApiRoute(url, error.config?.method);

            // Tentativas de autenticação falhadas não encerram
            // a sessão — a própria vista de login mostra o erro.
            // O logout também não deve disparar o aviso de expiração.
            const isAuthAttempt =
                url.includes("/client-auth/login") ||
                url.includes("/client-auth/register") ||
                url.includes("/auth/login") ||
                url.includes("/auth/logout");

            if (isClientRoute && !isAuthAttempt) {

                localStorage.removeItem("client_token");
                localStorage.removeItem("client_data");

                // A memória do store também tem de ser limpa,
                // senão a UI continua a parecer autenticada.
                window.dispatchEvent(
                    new Event("client-session-expired")
                );

            }

            /*
             * Sessão administrativa: o servidor responde 401 quando o
             * JWT expirou, quando a sessão foi revogada (logout) ou
             * quando ficou inativa. Sem isto, o /admin ficava montado
             * com o token antigo no localStorage — era o sintoma de
             * "entra de manhã e ainda está autenticado".
             */
            if (!isClientRoute && !isAuthAttempt) {

                expireAdminSession();

            }

        }

        return Promise.reject(error);

    }
);


export default api;

