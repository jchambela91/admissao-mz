import axios from "axios";

const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL
});

const isStudyMaterialClientRoute = (url) =>
    url.includes("/study-material/subject/") ||
    /\/study-material\/[^/]+\/(open|file)(\?|$)/.test(url);

const isClientApiRoute = (url) => {
    const clientRoutes = [
        "/client-auth",
        "/exam-attempts",
        "/student-answers",
        "/client/exams",
        "/exams/published",
        "/exams/subject",
        "/subscriptions/me"
    ];

    return clientRoutes.some((route) => url.includes(route)) ||
        /\/exams\/[^/?]+\/document(?:\?|$)/.test(url) ||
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

        const isClientRoute = isClientApiRoute(url);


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

            const isClientRoute = isClientApiRoute(url);

            // Tentativas de autenticação falhadas não encerram
            // a sessão — a própria vista de login mostra o erro.
            const isAuthAttempt =
                url.includes("/client-auth/login") ||
                url.includes("/client-auth/register");

            if (isClientRoute && !isAuthAttempt) {

                localStorage.removeItem("client_token");
                localStorage.removeItem("client_data");

                // A memória do store também tem de ser limpa,
                // senão a UI continua a parecer autenticada.
                window.dispatchEvent(
                    new Event("client-session-expired")
                );

            }

        }

        return Promise.reject(error);

    }
);


export default api;

