import { createRouter, createWebHistory } from "vue-router";

import {
    isAdminSessionValid,
    ensureAdminWatcher,
    clearAdminSession
} from "../utils/adminSession.js";

import {
    CLIENT_IDLE_MS,
    SESSION_KEYS,
    clearSessionStorage,
    isSessionActive
} from "../utils/sessionGuard.js";

import {
    getSubscriptionSnapshot,
    hasStudyAccess
} from "../utils/clientSubscription.js";
import { clearTrial, isTrialActive } from "../utils/clientTrial.js";

// ======================================================
// ADMIN
// ======================================================

import Login from "../views/Login.vue";
import AdminLayout from "../layouts/AdminLayout.vue";
import Dashboard from "../views/Dashboard.vue";
import Clients from "../views/Clients.vue";
import Users from "../views/Users.vue";
import Auth from "../views/Auth.vue";
import Accounts from "../views/Accounts.vue";
import Universities from "../views/Universities.vue";
import Facultades from "../views/Facultades.vue";
import Courses from "../views/Courses.vue";
import Subject from "../views/Subject.vue";
import CourseSubjects from "../views/CourseSubjects.vue";
import UploadPDF from "../views/UploadPDF.vue";
import UploadBulk from "../views/UploadBulk.vue";
import UploadExcel from "../views/UploadExcel.vue";
import Topics from "../views/Topics.vue";
import Questions from "../views/Questions.vue";
import StudyMaterials from "../views/StudyMaterials.vue";
import Contacts from "../views/Contacts.vue";
import Subscriptions from "../views/Subscriptions.vue";
import Scholarships from "../views/Scholarships.vue";

// ======================================================
// CLIENTE
// ======================================================

import ClientDashboard from "../views/client/ClientDashboard.vue";
import ClientProfile from "../views/client/ClientProfile.vue";
import ClientSubscription from "../views/client/ClientSubscription.vue";

// ======================================================
// ROTAS
// ======================================================

const routes = [

    // ==================================================
    // LOGIN ADMINISTRATIVO
    // ==================================================

    {
        path: "/admin/login",
        name: "login",
        component: Login
    },

    // ==================================================
    // WEBSITE PÚBLICO
    // ==================================================

    {
        path: "/",
        component: () =>
            import("../layouts/PublicLayout.vue"),

        children: [

            // HOME
            {
                path: "/",
                name: "Home",
                component: () =>
                    import("../views/public/Home.vue")
            },

            // UNIVERSIDADES
            {
                path: "/universidades",
                name: "Universities",
                component: () =>
                    import("../views/public/Universities.vue")
            },

            // A ANTIGA PÁGINA PÚBLICA DE EXAMES PASSOU PARA
            // A ÁREA DO ESTUDANTE; REDIRIGIR LINKS ANTIGOS.
            {
                path: "/exames",
                redirect: "/"
            },

            // CADASTRO
            {
                path: "/cadastro",
                name: "ClientRegister",
                component: () =>
                    import("../views/client/ClientRegister.vue")
            },

            // LOGIN CLIENTE
            {
                path: "/login",
                name: "ClientLogin",
                component: () =>
                    import("../views/client/ClientLogin.vue")
            },

            // ASSISTENTE
            {
                path: "/assistente",
                name: "Assistant",
                component: () =>
                    import("../views/public/AiAssistant.vue")
            },

            // BOLSAS DE ESTUDO (acesso pago)
            {
                path: "/bolsas-de-estudo",
                name: "ScholarshipsGate",
                component: () => import("../views/public/PanelGate.vue"),
                props: { panel: "scholarships" }
            },

            // CRIAÇÃO DE CV (acesso pago)
            {
                path: "/criar-cv",
                name: "CvGate",
                component: () => import("../views/public/PanelGate.vue"),
                props: { panel: "cv" }
            },

            // SOBRE NÓS
            {
                path: "/sobre-nos",
                name: "About",
                component: () =>
                    import("../views/public/About.vue")
            },

            // CONTACTO
            {
                path: "/contacto",
                name: "Contact",
                component: () =>
                    import("../views/public/Contact.vue")
            }
        ]
    },

    // ==================================================
    // ÁREA PRIVADA DO CLIENTE
    // ==================================================

    {
        path: "/client/dashboard",
        name: "ClientDashboard",
        component: ClientDashboard,

        meta: {
            requiresClientAuth: true,
            requiresSubscription: true
        }
    },

    {
        path: "/client/profile",
        name: "ClientProfile",
        component: ClientProfile,

        meta: {
            requiresClientAuth: true
        }
    },

    {
        path: "/client/subscription",
        name: "ClientSubscription",
        component: ClientSubscription,
        meta: { requiresClientAuth: true }
    },

    {
        path: "/client/bolsas",
        name: "ClientScholarships",
        component: () => import("../views/client/ClientScholarships.vue"),
        meta: { requiresClientAuth: true }
    },

    {
        path: "/client/cv",
        name: "ClientCv",
        component: () => import("../views/client/ClientCv.vue"),
        meta: { requiresClientAuth: true }
    },

    {
        path: "/client/university/:id",
        name: "ClientUniversityDetails",
        component: () =>
            import("../views/client/ClientUniversityDetails.vue"),

        meta: {
            requiresClientAuth: true
        }
    },

    {
        path: "/client/faculty/:id",
        name: "ClientFacultyDetails",
        component: () =>
            import("../views/client/ClientFacultyDetails.vue"),

        meta: {
            requiresClientAuth: true
        }
    },

    {
        path: "/client/course/:id",
        name: "ClientCourseDetails",
        component: () =>
            import("../views/client/ClientCourseDetails.vue"),

        meta: {
            requiresClientAuth: true
        }
    },

    {
        path: "/client/subject/:id",
        name: "ClientSubjectDetails",
        component: () =>
            import("../views/client/ClientSubjectDetails.vue"),

        meta: {
            requiresClientAuth: true,
            requiresSubscription: true
        }
    },

    // ==================================================
    // EXAMES DO CLIENTE
    // ==================================================

    {
        path: "/client/exams",
        name: "ClientExams",
        component: () =>
            import("../views/client/ClientExams.vue"),

        meta: {
            requiresClientAuth: true,
            requiresSubscription: true
        }
    },

    {
        path: "/client/exames-resolvidos",
        name: "ClientSolvedExams",
        component: () =>
            import("../views/client/ClientSolvedExams.vue"),

        meta: {
            requiresClientAuth: true,
            requiresSubscription: true
        }
    },

    {
        path: "/client/perguntas-frequentes",
        name: "ClientFrequentQuestions",
        component: () =>
            import("../views/client/ClientFrequentQuestions.vue"),

        meta: {
            requiresClientAuth: true,
            requiresSubscription: true
        }
    },

    {
        path: "/client/assistente",
        name: "ClientAssistant",
        component: () =>
            import("../views/client/ClientAssistant.vue"),

        meta: {
            requiresClientAuth: true,
            requiresSubscription: true
        }
    },

    {
        path: "/client/results",
        name: "ClientResults",
        component: () =>
            import("../views/client/ClientResults.vue"),
        meta: {
            requiresClientAuth: true,
            requiresSubscription: true
        }
    },

    // ==================================================
    // EXECUÇÃO DO EXAME
    // ==================================================

    {
        path: "/client/exam/:attemptId",
        name: "ClientExamRunner",
        component: () =>
            import("../views/client/ClientExamRunner.vue"),

        meta: {
            requiresClientAuth: true,
            requiresSubscription: true
        }
    },

    // ==================================================
    // RESULTADO DO EXAME
    // ==================================================

    {
        path: "/client/exam/:attemptId/result",
        name: "ClientExamResult",
        component: () =>
            import("../views/client/ClientExamResult.vue"),

        meta: {
            requiresClientAuth: true
        }
    },

    // ==================================================
    // AUTENTICAÇÃO ADMIN
    // ==================================================

    {
        path: "/auth",
        name: "auth",
        component: Auth,

        meta: {
            requiresAuth: true
        }
    },

    // ==================================================
    // ADMIN
    // ==================================================

    {
        path: "/admin",

        component: AdminLayout,

        meta: {
            requiresAuth: true
        },

        children: [

            // DASHBOARD
            {
                path: "/admin",
                name: "dashboard",
                component: Dashboard
            },

            // CLIENTES
            {
                path: "/clients",
                name: "clients",
                component: Clients
            },

            {
                path: "/subscriptions",
                name: "subscriptions",
                component: Subscriptions,
                meta: { requiresAuth: true }
            },

            {
                path: "/scholarships",
                name: "scholarships",
                component: Scholarships,
                meta: { requiresAuth: true }
            },

            {
                path: "/promos",
                name: "promos",
                component: () => import("../views/Promos.vue"),
                meta: { requiresAuth: true }
            },

            {
                path: "/assistant",
                name: "assistant-admin",
                component: () => import("../views/AssistantAdmin.vue"),
                meta: { requiresAuth: true }
            },

            // UTILIZADORES
            {
                path: "/users",
                name: "users",
                component: Users
            },

            // CONTAS
            {
                path: "/account",
                name: "account",
                component: Accounts
            },

            // UNIVERSIDADES
            {
                path: "/universities",
                name: "universities",
                component: Universities
            },

            // FACULDADES
            {
                path: "/facultades",
                name: "faculdades",
                component: Facultades
            },

            // CURSOS
            {
                path: "/courses",
                name: "courses",
                component: Courses
            },

            // DISCIPLINAS
            {
                path: "/disciplinas",
                name: "disciplinas",
                component: Subject
            },

            // CURSO ↔ DISCIPLINAS
            {
                path: "/course-subjects",
                name: "course-subjects",
                component: CourseSubjects
            },

            // UPLOAD PDF
            {
                path: "/uploadPdf",
                name: "uploadPdf",
                component: UploadPDF,
                meta: { requiresAuth: true }
            },

            // UPLOAD EM MASSA
            {
                path: "/uploadBulk",
                name: "uploadBulk",
                component: UploadBulk,
                meta: { requiresAuth: true }
            },

            // EXAMES POR EXCEL (título + questões + alíneas + respostas)
            {
                path: "/uploadExcel",
                name: "UploadExcel",
                component: UploadExcel,
                meta: { requiresAuth: true }
            },

            // EDITAIS
            {
                path: "/editais",
                name: "editais",
                component: () => import("../views/Editais.vue"),
                meta: { requiresAuth: true }
            },

            // MATERIAIS DE ESTUDO
            {
                path: "/study-materials",
                name: "studyMaterials",
                component: StudyMaterials,
                meta: { requiresAuth: true }
            },

            // MENSAGENS DE CONTACTO
            {
                path: "/contacts",
                name: "contacts",
                component: Contacts,
                meta: { requiresAuth: true }
            },

            // TÓPICOS
            {
                path: "/topics",
                name: "Topics",
                component: Topics
            },

            // QUESTÕES
            {
                path: "/questions",
                name: "questions",
                component: Questions
            },
            //EXAMES
            {
              path: "/exams",
              name: "Exams",
               component: () => import("../views/Exams.vue"),
              meta: { requiresAuth: true }
             },
             {
             path: "/exams/:id/questions",
             name: "ExamQuestions",
              component: () => import("../views/ExamQuestions.vue"),
              meta: { requiresAuth: true }
},
             {
             path: "/exams/:examId/extraction",
             name: "ExamExtractionReview",
              component: () => import("../views/ExamExtractionReview.vue"),
              meta: { requiresAuth: true }
}
        ]
    }
];

// ======================================================
// CRIAÇÃO DO ROUTER
// ======================================================

const router = createRouter({

    history: createWebHistory(),

    routes
});

// ======================================================
// GUARD GLOBAL
// ======================================================

router.beforeEach(async (to) => {

    /*
     * ==============================================
     * ESTADO DAS SESSÕES
     * ==============================================
     *
     * Já não basta "existe token?": o JWT pode estar expirado
     * (o do admin durava 1 dia e sobrevivia à noite) e a sessão
     * pode ter ficado inativa. Só é válida se as três coisas
     * estiverem certas: token, expiração e última atividade.
     */

    const adminToken =
        localStorage.getItem("token");

    const adminSessionValid =
        isAdminSessionValid();

    const clientToken =
        localStorage.getItem("client_token");

    const clientSessionValid =
        isSessionActive({
            tokenKey: SESSION_KEYS.client.token,
            lastActivityKey: SESSION_KEYS.client.lastActivity,
            idleMs: CLIENT_IDLE_MS
        });

    const clientSession =
        JSON.parse(localStorage.getItem(SESSION_KEYS.client.user) || "null");


    // ==============================================
    // ROTAS ADMINISTRATIVAS
    // ==============================================

    if (to.meta.requiresAuth && !adminSessionValid) {

        clearAdminSession();

        return {
            name: "login",
            // Só mostra o aviso quando havia mesmo uma sessão.
            query: adminToken ? { expired: "1" } : {}
        };
    }

    if (adminSessionValid) {
        // Mantém o relógio de inatividade ativo em qualquer página.
        ensureAdminWatcher();
    }


    // ==============================================
    // ADMIN JÁ AUTENTICADO
    // ==============================================

    if (to.name === "login" && adminSessionValid) {
        return {
            name: "dashboard"
        };
    }


    // ==============================================
    // ROTAS DO CLIENTE
    // ==============================================

    if (
        to.meta.requiresClientAuth &&
        !clientSessionValid
    ) {
        // Limpar aqui evita o ciclo ClientLogin -> ClientDashboard
        // causado por um token antigo ainda presente no localStorage.
        clearSessionStorage(SESSION_KEYS.client);

        return {
            name: "ClientLogin"
        };
    }


    if ( to.name === "ClientLogin" && clientSessionValid){
        return {
            name: "ClientDashboard"
        };
    }

    // ==============================================
    // SUBSCRIÇÃO ACTIVA (PAINEL DE ESTUDOS)
    //
    // Sem subscrição validada o aluno só entra em
    // /client/subscription, perfil e login. Uma falha de
    // rede não bloqueia (o servidor continua a validar).
    // ==============================================

    if (to.meta.requiresSubscription && clientSessionValid) {
        try {
            const summary = await getSubscriptionSnapshot();

            if (hasStudyAccess(summary?.subscription?.status)) {
                // Subscricao paga: a demonstracao ja nao e necessaria.
                clearTrial();
            } else if (!isTrialActive(clientSession)) {
                return {
                    name: "ClientSubscription",
                    query: { blocked: "1" }
                };
            }
        } catch {
            // Sem rede para confirmar: não trancar o aluno fora.
        }
    }

    return true;
});

export default router;

