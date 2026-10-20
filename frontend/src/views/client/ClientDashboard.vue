<script setup>
import { ref, computed, onMounted,onBeforeUnmount} from "vue";
import { useRouter } from "vue-router";
import api from "../../services/api.js";
import { useClientAuthStore } from "../../stores/clientAuthStore.js";
import ClientHeader from "../../components/client/ClientHeader.vue";
import studentHeroIllustration from "../../assets/student-hero-illustration.png";
import { resolveUploadUrl } from "../../services/media.js";

const router = useRouter();
const clientAuthStore = useClientAuthStore();

const universities = ref([]);
const subjects = ref([]);
const loading = ref(true);
const error = ref("");
const subscriptionSummary = ref(null);
let subscriptionPolling = null;

const loadSubscription = async () => {
    try {
        const response = await api.get("/subscriptions/me");
        subscriptionSummary.value = response.data;
    } catch (err) {
        console.error("Erro ao carregar subscrição:", err);
    }
};

const pendingSubscriptionPayment = computed(() => subscriptionSummary.value?.recent_payments?.find(
    (payment) => ["pending", "processing"].includes(payment.status)
));

const openSubscription = () => router.push({ name: "ClientSubscription" });
const scrollToTop = () => window.scrollTo({ top: 0, behavior: "smooth" });

/*
|--------------------------------------------------------------------------
| Cliente autenticado
|--------------------------------------------------------------------------
*/
const client = computed(() => clientAuthStore.client);

/*
|--------------------------------------------------------------------------
| Buscar universidades
|--------------------------------------------------------------------------
*/
const loadUniversities = async () => {
    loading.value = true;
    error.value = "";

    // Permite tentar outra vez os logotipos que falharam.
    failedLogos.value = [];

    try {
        const response = await api.get("/universities");

        /*
        | O controller pode retornar:
        |
        | [ ...universidades ]
        |
        | ou:
        |
        | { universities: [...] }
        */
        if (Array.isArray(response.data)) {
            universities.value = response.data;
        } else if (Array.isArray(response.data.universities)) {
            universities.value = response.data.universities;
        } else if (Array.isArray(response.data.data)) {
            universities.value = response.data.data;
        } else {
            universities.value = [];
        }

    } catch (err) {
        console.error("Erro ao carregar universidades:", err);

        error.value =
            err.response?.data?.message ||
            "Não foi possível carregar as universidades.";
    } finally {
        loading.value = false;
    }
};

/*
|--------------------------------------------------------------------------
| Disciplinas disponíveis
|--------------------------------------------------------------------------
*/
const loadSubjects = async () => {
    try {
        const response = await api.get("/subjects");

        subjects.value =
            Array.isArray(response.data?.subjects)
                ? response.data.subjects
                : [];
    } catch (err) {
        console.error("Erro ao carregar disciplinas:", err);

        subjects.value = [];
    }
};

/*
|--------------------------------------------------------------------------
| Tentativas do aluno (exames realizados / resultados)
|--------------------------------------------------------------------------
*/
const attempts = ref([]);

const loadAttempts = async () => {
    try {
        const response = await api.get("/exam-attempts/my");

        attempts.value =
            Array.isArray(response.data?.attempts)
                ? response.data.attempts
                : [];
    } catch (err) {
        console.error("Erro ao carregar tentativas:", err);

        attempts.value = [];
    }
};

/* Exames realizados = tentativas iniciadas. */
const examsTaken = computed(() => attempts.value.length);

/* Resultados = tentativas já com nota (submetidas ou expiradas). */
const resultsCount = computed(
    () =>
        attempts.value.filter(
            attempt =>
                attempt.status === "submitted" ||
                attempt.status === "expired"
        ).length
);

const recentActivity = computed(() =>
    [...attempts.value]
        .sort((a, b) => new Date(b.submitted_at || b.started_at || 0) - new Date(a.submitted_at || a.started_at || 0))
        .slice(0, 3)
);

const formatActivityDate = (attempt) => {
    const value = attempt.submitted_at || attempt.started_at;
    if (!value) return "Data indisponível";
    return new Date(value).toLocaleString("pt-MZ", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit"
    });
};

const activityAction = (attempt) => {
    if (attempt.status === "in_progress") return "Está a fazer um exame";
    if (attempt.status === "expired") return "Terminou uma tentativa";
    return "Concluiu um exame";
};

/*
|--------------------------------------------------------------------------
| Logotipo da universidade
|--------------------------------------------------------------------------
| O caminho vem da base de dados (ex.: /src/uploads/uem.png).
| O resolveUploadUrl transforma-o na URL pública do backend
| e devolve null quando não há logotipo, para o cartão cair
| no ícone genérico.
|--------------------------------------------------------------------------
*/
const failedLogos = ref([]);

const logoUrl = (university) => {
    if (failedLogos.value.includes(university.id)) {
        return null;
    }

    return resolveUploadUrl(university.logo);
};

const markLogoFailed = (university) => {
    if (!failedLogos.value.includes(university.id)) {
        failedLogos.value = [...failedLogos.value, university.id];
    }
};

/*
|--------------------------------------------------------------------------
| Navegar para as faculdades da universidade
|--------------------------------------------------------------------------
*/
const openUniversity = (university) => {
    router.push({
        name: "ClientUniversityDetails",
        params: {
            id: university.id
        }
    });
};

const openExams = () => {
     router.push({ name: "ClientExams" });
     }; 

const scrollToUniversities = () => {
    const section = document.getElementById("courses-section");
    if (!section) return;
    const top = section.getBoundingClientRect().top + window.scrollY - 86;
    window.scrollTo({ top, behavior: "smooth" });
};

const openSubjects = () => {
    router.push({ name: "ClientExams", query: { focus: "subject" } });
};

const openResults = () => {
    router.push({ name: "ClientResults" });
};

/*
|--------------------------------------------------------------------------
| Perfil
|--------------------------------------------------------------------------
*/
const openProfile = () => {
    router.push({
        name: "ClientProfile"
    });
};

/*
|--------------------------------------------------------------------------
| Logout
|--------------------------------------------------------------------------
*/

onMounted(async () => {
    try {
        if (!clientAuthStore.client && clientAuthStore.token) {
            await clientAuthStore.getMe();
        }

        await Promise.all([
            loadUniversities(),
            loadSubjects(),
            loadAttempts(),
            loadSubscription()
        ]);
        subscriptionPolling = window.setInterval(loadSubscription, 7000);
    } catch (err) {
        console.error(err);
    }
});

onBeforeUnmount(() => {
    if (subscriptionPolling) window.clearInterval(subscriptionPolling);
});
</script>

<template>
    <div class="client-dashboard">

        <!-- =========================================================
             NAVBAR
        ========================================================== -->
        <ClientHeader />


        <!-- =========================================================
             CONTEÚDO
        ========================================================== -->
        <main class="container-fluid px-4 py-4">

            <!-- HERO -->
            <section class="welcome-card mb-4">

                <div class="row align-items-center">

                    <div class="col-lg-8">

                        <span class="welcome-badge">
                            <i class="bi bi-stars me-1"></i>
                            Área do estudante
                        </span>

                        <h1 class="welcome-title mt-3">
                            Olá, {{ client?.name || "Estudante" }}! 
                        </h1>

                        <p class="welcome-text">
                            Prepare os exames antecipadamente e acompanhe a sua evolução.                          
                           
                        </p>

                        <div class="d-flex gap-2 flex-wrap">

                            <button
                                class="btn btn-light btn-sm px-3"
                                @click="scrollToUniversities"
                            >
                                <i class="bi bi-book me-2"></i>
                                Explorar universidades
                            </button>

                            <button
                                class="btn btn-outline-light btn-sm px-3"
                                @click="openProfile"
                            >
                                <i class="bi bi-person me-2"></i>
                                Meu perfil
                            </button>

                        </div>

                    </div>

                    <div class="col-lg-4 d-none d-lg-flex justify-content-center">

                        <div class="hero-illustration">
                            <img
                                :src="studentHeroIllustration"
                                alt="Livros, computador e capelo de estudante"
                                class="student-illustration-image"
                            >

                            <div class="hero-note">
                                <i class="bi bi-graph-up-arrow"></i>
                                Mais estudo, mais oportunidades para o seu futuro.
                            </div>

                        </div>

                    </div>

                </div>

            </section>




            <!-- =====================================================
                 ESTATÍSTICAS
            ====================================================== -->
            <section class="row g-3 mb-4">

                <!-- Cursos -->
                <div class="col-xl-3 col-md-6">

                    <div class="stat-card">

                        <div class="stat-icon bg-primary-subtle text-primary">
                            <i class="bi bi-book-half"></i>
                        </div>

                        <div>
                            <div class="stat-label">
                                Universidades
                            </div>

                            <div class="stat-value">
                                {{ universities.length }}
                            </div>
                        </div>

                    </div>

                </div>


                <!-- Disciplinas -->
                <div class="col-xl-3 col-md-6">

                    <div class="stat-card">

                        <div class="stat-icon bg-success-subtle text-success">
                            <i class="bi bi-journal-text"></i>
                        </div>

                        <div>
                            <div class="stat-label">
                                Disciplinas
                            </div>

                            <div class="stat-value">
                                {{ subjects.length }}
                            </div>
                        </div>

                    </div>

                </div>


                <!-- Exames -->
                <div class="col-xl-3 col-md-6">

                    <div class="stat-card">

                        <div class="stat-icon bg-warning-subtle text-warning">
                            <i class="bi bi-file-earmark-text"></i>
                        </div>

                        <div>
                            <div class="stat-label">
                                Exames realizados
                            </div>

                            <div class="stat-value">
                                {{ examsTaken }}
                            </div>
                        </div>

                    </div>

                </div>


                <!-- Resultados -->
                <div class="col-xl-3 col-md-6">

                    <div class="stat-card">

                        <div class="stat-icon bg-danger-subtle text-danger">
                            <i class="bi bi-trophy"></i>
                        </div>

                        <div>
                            <div class="stat-label">
                                Resultados
                            </div>

                            <div class="stat-value">
                                {{ resultsCount }}
                            </div>
                        </div>

                    </div>

                </div>

            </section>



            <!-- =====================================================
                 CURSOS
            ====================================================== -->
            <section id="courses-section">

                <div class="section-heading mb-4">

                    <div>
                        <span class="section-kicker">
                            APRENDA E PREPARE-SE
                        </span>

                        <h2 class="section-title">
                            Universidades disponíveis
                        </h2>

                        <p class="text-muted mb-0">
                            Escolha uma universidade para ver as faculdades e os cursos.
                        </p>
                    </div>

                    <button
                        class="btn btn-outline-primary"
                        @click="loadUniversities"
                    >
                        <i class="bi bi-arrow-clockwise me-1"></i>
                        Atualizar
                    </button>

                </div>


                <!-- LOADING -->
                <div
                    v-if="loading"
                    class="row g-3"
                >

                    <div
                        v-for="n in 6"
                        :key="n"
                        class="col-xl-3 col-lg-4 col-md-6"
                    >

                        <div class="course-card skeleton-card">

                            <div class="skeleton skeleton-image"></div>

                            <div class="p-4">

                                <div class="skeleton skeleton-title"></div>

                                <div class="skeleton skeleton-line"></div>

                                <div class="skeleton skeleton-line short"></div>

                            </div>

                        </div>

                    </div>

                </div>


                <!-- ERRO -->
                <div
                    v-else-if="error"
                    class="alert alert-danger border-0 shadow-sm"
                >
                    <i class="bi bi-exclamation-triangle me-2"></i>
                    {{ error }}

                    <button
                        class="btn btn-sm btn-danger ms-3"
                    @click="loadUniversities"
                >
                    Tentar novamente
                    </button>
                </div>


                <!-- SEM UNIVERSIDADES -->
                <div
                    v-else-if="universities.length === 0"
                    class="empty-state"
                >

                    <div class="empty-icon">
                        <i class="bi bi-buildings"></i>
                    </div>

                    <h4>
                        Nenhuma universidade disponível
                    </h4>

                    <p class="text-muted">
                        Ainda não existem universidades disponíveis para consulta.
                    </p>

                </div>


                <!-- UNIVERSIDADES -->
                <div
                    v-else
                    class="row g-3"
                >

                    <div
                        v-for="university in universities"
                        :key="university.id"
                        class="col-xl-3 col-lg-4 col-md-6"
                    >

                        <article class="course-card">

                            <!-- imagem/ilustração -->
                            <div class="course-cover">

                                <div class="course-pattern"></div>

                                <div
                                    v-if="logoUrl(university)"
                                    class="course-logo"
                                >
                                    <img
                                        :src="logoUrl(university)"
                                        :alt="`Logotipo da ${university.name}`"
                                        loading="lazy"
                                        @error="markLogoFailed(university)"
                                    >
                                </div>

                                <div
                                    v-else
                                    class="course-icon"
                                >
                                    <i class="bi bi-buildings-fill"></i>
                                </div>

                            </div>


                            <!-- conteúdo -->
                            <div class="course-body">

                                <div class="course-meta">

                                    <div class="course-code">
                                        {{ university.short_name || "UNIVERSIDADE" }}
                                    </div>

                                    <span class="course-status">
                                        <i class="bi bi-check-circle-fill me-1"></i>
                                        Disponível
                                    </span>

                                </div>

                                <h3 class="course-title">
                                    {{ university.name }}
                                </h3>

                                <p class="course-description">
                                    {{
                                        university.description ||
                                        "Veja as faculdades, os cursos e as disciplinas desta universidade."
                                    }}
                                </p>


                                <div class="course-footer">

                                    <button
                                        class="btn btn-primary w-100"
                                        @click="openUniversity(university)"
                                    >
                                        Ver faculdades
                                        <i class="bi bi-arrow-right ms-2"></i>
                                    </button>

                                </div>

                            </div>

                        </article>

                    </div>

                </div>

            </section>


            <!-- =====================================================
                 ÁREA DE ESTUDO
            ====================================================== -->
            <section class="mt-4">

                <div class="section-heading mb-4">

                    <div>

                        <span class="section-kicker">
                            SUA PREPARAÇÃO
                        </span>

                        <h2 class="section-title">
                            Área de estudo
                        </h2>

                    </div>

                </div>


                <div class="row g-3">

                    <div class="col-lg-4">

                        <div class="action-card">

                            <div class="action-icon">
                                <i class="bi bi-journal-bookmark-fill"></i>
                            </div>

                            <h4>
                                Minhas disciplinas
                            </h4>

                            <p>
                                Consulte as disciplinas associadas
                                aos seus cursos.
                            </p>

                           
<!-- MINHAS DISCIPLINAS -->
<button
    class="btn btn-outline-primary"
    @click="openSubjects"
>
    Ver disciplinas
    <i class="bi bi-arrow-right ms-2"></i>
</button>










                        </div>

                    </div>


                    <div class="col-lg-4">

                        <div class="action-card">

                            <div class="action-icon">
                                <i class="bi bi-pencil-square"></i>
                            </div>

                            <h4>
                                Exames
                            </h4>

                            <p>
                                Faça exames de preparação e teste
                                os seus conhecimentos.
                            </p>

                           
<button
    class="btn btn-outline-primary"
    @click="openExams"
>
    Ver exames
    <i class="bi bi-arrow-right ms-2"></i>
</button>

                        </div>

                    </div>


                    <div class="col-lg-4">

                        <div class="action-card">

                            <div class="action-icon">
                                <i class="bi bi-bar-chart-fill"></i>
                            </div>

                            <h4>
                                Meus resultados
                            </h4>

                            <p>
                                Acompanhe o seu desempenho e veja
                                os resultados dos exames realizados.
                            </p>

                           <!-- RESULTADOS -->
<button
    class="btn btn-outline-primary"
    @click="openResults"
>
    Ver resultados
    <i class="bi bi-arrow-right ms-2"></i>
</button>

                        </div>

                    </div>

                </div>

            </section>

            <section class="dashboard-overview-grid mb-4" :class="{ 'has-subscription': subscriptionSummary }">
                <div v-if="subscriptionSummary" class="subscription-dashboard-card">
                    <div class="subscription-heading">
                        <div class="subscription-dashboard-icon"><i class="bi bi-stars"></i></div>
                        <div>
                            <span class="subscription-kicker">ÁREA DE SUBSCRIÇÃO</span>
                            <h2>Plano de subscrição</h2>
                            <p>Aproveite ao máximo a plataforma Admissão Mz.</p>
                        </div>
                    </div>
                    <div v-if="pendingSubscriptionPayment" class="pending-subscription-payment" role="status">
                        <i class="bi bi-bell-fill me-1"></i>
                        Pedido {{ pendingSubscriptionPayment.provider === 'mpesa' ? 'M-Pesa' : 'e-Mola' }} de {{ Number(pendingSubscriptionPayment.amount).toLocaleString('pt-MZ', { minimumFractionDigits: 2 }) }} MT enviado. Verifique o telefone e confirme o PIN na interface da carteira. Esta página será actualizada automaticamente.
                    </div>
                    <p v-if="subscriptionSummary.subscription.status === 'active' || subscriptionSummary.subscription.status === 'expiring_soon'">
                        A sua subscrição está activa até {{ new Date(subscriptionSummary.subscription.expires_at).toLocaleDateString('pt-MZ') }}.
                    </p>
                    <p v-else-if="subscriptionSummary.subscription.status === 'expired_grace'">
                        A subscrição expirou. Pode continuar a fazer exames; renove nos próximos {{ subscriptionSummary.subscription.days_left }} dia(s) para manter o plano actualizado.
                    </p>
                    <p v-else-if="subscriptionSummary.subscription.status === 'expired'">
                        A subscrição está vencida. Pode continuar a fazer exames e renovar quando desejar.
                    </p>
                    <p v-else>
                        Ainda não tem uma subscrição. Pode realizar os exames disponíveis e subscrever quando desejar.
                    </p>
                    <div class="subscription-bottom-row">
                        <span class="subscription-price">
                            {{ Number(subscriptionSummary.plan?.amount || 0).toLocaleString('pt-MZ', { minimumFractionDigits: 2 }) }} MT / mês
                        </span>
                        <button class="btn subscription-manage-btn" @click="openSubscription">
                            Gerir subscrição <i class="bi bi-arrow-right ms-2"></i>
                        </button>
                    </div>
                </div>

                <aside class="activity-dashboard-card">
                    <div class="activity-heading">
                        <h2><i class="bi bi-clock-history me-2"></i>A minha atividade</h2>
                        <button class="activity-history-link" @click="openResults">Ver histórico <i class="bi bi-arrow-right ms-1"></i></button>
                    </div>
                    <div v-if="recentActivity.length" class="activity-list">
                        <div v-for="attempt in recentActivity" :key="attempt.id" class="activity-row">
                            <div class="activity-row-icon" :class="attempt.status === 'in_progress' ? 'is-active' : 'is-complete'">
                                <i :class="attempt.status === 'in_progress' ? 'bi bi-pencil-square' : 'bi bi-check2-circle'"></i>
                            </div>
                            <div class="activity-row-copy">
                                <strong>{{ activityAction(attempt) }}</strong>
                                <span>{{ attempt.exam?.title || 'Exame' }}<template v-if="attempt.exam?.year"> · {{ attempt.exam.year }}</template></span>
                            </div>
                            <time>{{ formatActivityDate(attempt) }}</time>
                        </div>
                    </div>
                    <div v-else class="activity-empty">
                        <i class="bi bi-journal-check"></i>
                        <span>As suas atividades de estudo aparecerão aqui.</span>
                    </div>
                </aside>
            </section>


        </main>


        <!-- =========================================================
             FOOTER
        ========================================================== -->
        <footer class="dashboard-footer mt-5">

            <div class="container-fluid px-4">

                <div class="d-flex justify-content-between align-items-center flex-wrap gap-2">

                    <span>
                        © {{ new Date().getFullYear() }} Admissão Mz
                    </span>

                    <span>
                        Área do estudante
                    </span>

                </div>

            </div>

        </footer>

    </div>
</template>


<style scoped>

/* ================================================================
   GERAL
================================================================ */

.client-dashboard {
    min-height: 100vh;
    background: #f3f8fb;
    color: #1f2937;
}

.client-dashboard #courses-section {
    scroll-margin-top: 86px;
}


/* ================================================================
   NAVBAR
================================================================ */

.navbar {
    min-height: 72px;
    position: sticky;
    top: 0;
    z-index: 20;
    background: rgba(255, 255, 255, .96) !important;
    backdrop-filter: blur(12px);
}

.navbar-brand {
    font-size: 1.25rem;
    color: #173653 !important;
    white-space: nowrap;
}

.dashboard-nav-links {
    margin: 0 auto;
}

.dashboard-nav-link {
    border: 0;
    border-radius: 10px;
    padding: 9px 12px;
    background: transparent;
    color: #526b82;
    font-size: .82rem;
    font-weight: 650;
    white-space: nowrap;
    transition: background .18s ease, color .18s ease;
}

.dashboard-nav-link i {
    margin-right: 5px;
    color: #54748f;
}

.dashboard-nav-link:hover,
.dashboard-nav-link.active {
    color: #205c82;
    background: #e8f3fa;
}

.dashboard-nav-link.active i {
    color: #1682b7;
}

.notification-btn {
    width: 42px;
    height: 42px;
}

.profile-button {
    background: transparent;
    border: 0;
}

.profile-button::after {
    margin-left: 8px;
}

.avatar {
    width: 40px;
    height: 40px;
    border-radius: 50%;
    background: #2d607e;
    color: white;
    display: flex;
    align-items: center;
    justify-content: center;
    font-weight: 700;
}

.extra-small {
    font-size: 0.72rem;
}


/* ================================================================
   HERO
================================================================ */

.welcome-card {
    position: relative;
    overflow: hidden;
    border-radius: 18px;
    padding: 24px 28px;
    color: #173653;
    background:
        linear-gradient(
            135deg,
            #eaf5fc 0%,
            #dceefa 60%,
            #d2eaf3 100%
        );
    border: 1px solid #d9eaf4;
    box-shadow: 0 12px 28px rgba(35, 77, 104, 0.09);
    animation: dashboardRiseIn .62s cubic-bezier(.2, .75, .25, 1) both;
}

.welcome-card::before {
    content: "";
    position: absolute;
    width: 350px;
    height: 350px;
    border-radius: 50%;
    background: rgba(37, 139, 186, 0.08);
    right: -100px;
    top: -150px;
}

.welcome-card::after {
    content: "";
    position: absolute;
    width: 220px;
    height: 220px;
    border-radius: 50%;
    background: rgba(31, 155, 139, 0.08);
    left: 40%;
    bottom: -160px;
}

.welcome-badge {
    display: inline-flex;
    align-items: center;
    padding: 6px 12px;
    border-radius: 30px;
    background: #d8ecf8;
    color: #24628a;
    font-size: 0.78rem;
    font-weight: 700;
}

.welcome-title {
    color: #122d4a;
    font-size: clamp(1.8rem, 3.5vw, 2.35rem);
    font-weight: 800;
    letter-spacing: -.035em;
}

.welcome-text {
    max-width: 680px;
    font-size: .94rem;
    color: #526b82;
    font-size: .9rem;
    line-height: 1.55;
}

.welcome-card .btn-light {
    color: #fff;
    background: #1682b7;
    border-color: #1682b7;
}

.welcome-card .btn-light:hover {
    background: #126f9e;
    border-color: #126f9e;
}

.welcome-card .btn-outline-light {
    color: #31536d;
    border-color: #b9d0df;
    background: rgba(255, 255, 255, .48);
}

.welcome-card .btn-outline-light:hover {
    color: #173653;
    background: #fff;
}


/* ================================================================
   HERO ILUSTRAÇÃO
================================================================ */

.hero-illustration {
    position: relative;
    width: 340px;
    height: 220px;
}

.student-illustration-image {
    position: absolute;
    left: 0;
    bottom: 0;
    width: 230px;
    height: auto;
    object-fit: contain;
}

.hero-note {
    position: absolute;
    z-index: 3;
    top: 58px;
    right: 0;
    width: 132px;
    padding: 12px;
    border: 1px solid #e5edf2;
    border-radius: 14px;
    background: rgba(255,255,255,.95);
    color: #536b81;
    box-shadow: 0 12px 26px rgba(35,77,104,.12);
    font-size: .74rem;
    line-height: 1.4;
}

.hero-note i {
    display: block;
    margin-bottom: 5px;
    color: #22a77c;
    font-size: 1.3rem;
}


/* ================================================================
   ESTATÍSTICAS
================================================================ */

.stat-card {
    background: white;
    border-radius: 13px;
    padding: 12px 13px;
    display: flex;
    align-items: center;
    gap: 10px;
    border: 1px solid #edf0f5;
    box-shadow: 0 6px 20px rgba(20, 30, 50, 0.04);
    transition: transform 0.25s ease, box-shadow 0.25s ease, border-color 0.25s ease;
    animation: dashboardRiseIn .55s cubic-bezier(.2, .75, .25, 1) both;
}

.stat-card:hover {
    transform: translateY(-3px);
    border-color: #bdd8e5;
    box-shadow: 0 12px 28px rgba(45, 96, 126, 0.12);
}

.stat-icon {
    width: 38px;
    height: 38px;
    min-width: 38px;
    border-radius: 11px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 17px;
}

.stat-label {
    color: #6b7280;
    font-size: 0.7rem;
}

.stat-value {
    font-size: 1.25rem;
    font-weight: 800;
    margin-top: 2px;
}

.dashboard-overview-grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 16px;
}

.dashboard-overview-grid.has-subscription {
    grid-template-columns: minmax(0, 1.55fr) minmax(300px, .85fr);
}

.subscription-dashboard-card,
.activity-dashboard-card {
    min-width: 0;
    border: 1px solid #e6edf2;
    border-radius: 16px;
    background: #fff;
    box-shadow: 0 8px 24px rgba(25, 58, 81, .055);
    animation: dashboardRiseIn .58s cubic-bezier(.2, .75, .25, 1) both;
}
.subscription-dashboard-card { padding: 16px 18px; }
.subscription-heading { display: flex; align-items: center; gap: 10px; margin-bottom: 11px; }
.subscription-dashboard-icon { width: 40px; height: 40px; flex: 0 0 40px; display: grid; place-items: center; border-radius: 12px; background: #fff1d7; color: #df9820; font-size: 1.1rem; }
.subscription-kicker { color: #73879a; font-size: .62rem; font-weight: 800; letter-spacing: .1em; }
.subscription-dashboard-card h2 { margin: 1px 0 2px; color: #1c3550; font-size: 1rem; font-weight: 800; }
.subscription-dashboard-card p { margin: 0 0 8px; color: #667b8e; font-size: .76rem; line-height: 1.45; }
.pending-subscription-payment { max-width: 760px; margin: 9px 0; padding: 9px 12px; border: 1px solid #ffdf7e88; border-radius: 10px; background: #fff4cc; color: #704d00; font-size: .78rem; line-height: 1.45; }
.subscription-bottom-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.subscription-price { color: #1b3550; font-size: .94rem; font-weight: 800; }
.subscription-manage-btn { border: 0; border-radius: 9px; padding: 8px 12px; color: #fff; background: #24a47a; font-size: .76rem; font-weight: 700; white-space: nowrap; }
.subscription-manage-btn:hover { color: #fff; background: #1d8c68; }

.activity-dashboard-card { overflow: hidden; }
.activity-heading { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 16px 17px 12px; border-bottom: 1px solid #eef2f5; }
.activity-heading h2 { margin: 0; color: #1c3550; font-size: .98rem; font-weight: 800; white-space: nowrap; }
.activity-heading h2 i { color: #426d8b; }
.activity-history-link { border: 0; padding: 0; color: #167cac; background: transparent; font-size: .72rem; font-weight: 700; white-space: nowrap; }
.activity-list { padding: 0 14px; }
.activity-row { display: flex; align-items: center; gap: 9px; min-height: 59px; border-bottom: 1px solid #f0f3f5; }
.activity-row:last-child { border-bottom: 0; }
.activity-row-icon { width: 34px; height: 34px; flex: 0 0 34px; display: grid; place-items: center; border-radius: 10px; font-size: 1rem; }
.activity-row-icon.is-active { color: #147eae; background: #e5f3fa; }
.activity-row-icon.is-complete { color: #229b76; background: #e3f5ee; }
.activity-row-copy { display: flex; min-width: 0; flex: 1; flex-direction: column; gap: 2px; }
.activity-row-copy strong { overflow: hidden; color: #263d53; font-size: .72rem; text-overflow: ellipsis; white-space: nowrap; }
.activity-row-copy span { overflow: hidden; color: #738497; font-size: .67rem; text-overflow: ellipsis; white-space: nowrap; }
.activity-row time { flex: 0 0 auto; max-width: 72px; color: #76889a; font-size: .63rem; text-align: right; }
.activity-empty { display: flex; align-items: center; gap: 9px; min-height: 95px; padding: 16px; color: #718397; font-size: .76rem; }
.activity-empty i { color: #24a47a; font-size: 1.35rem; }


/* ================================================================
   SEÇÕES
================================================================ */

.section-heading {
    display: flex;
    justify-content: space-between;
    align-items: end;
    gap: 20px;
}

.section-kicker {
    font-size: 0.72rem;
    font-weight: 800;
    letter-spacing: 1.5px;
    color: #234d68;
}

.section-title {
    margin-top: 4px;
    margin-bottom: 5px;
    font-size: 1.55rem;
    font-weight: 800;
}


/* ================================================================
   CURSOS
================================================================ */

.course-card {
    height: 100%;
    background: white;
    border-radius: 14px;
    overflow: hidden;
    border: 1px solid #edf0f5;
    box-shadow: 0 8px 25px rgba(20, 30, 50, 0.05);
    transition: transform 0.25s ease, box-shadow 0.25s ease, border-color 0.25s ease;
    animation: dashboardRiseIn .55s cubic-bezier(.2, .75, .25, 1) both;
}

.course-card:hover {
    transform: translateY(-4px);
    border-color: #bdd8e5;
    box-shadow: 0 18px 38px rgba(45, 96, 126, 0.12);
}

.course-cover {
    height: 108px;
    position: relative;
    overflow: hidden;
    background:
        linear-gradient(
            135deg,
            #eaf4f8,
            #ffd39f
        );
    display: flex;
    align-items: center;
    justify-content: center;
}

.course-pattern {
    position: absolute;
    width: 220px;
    height: 220px;
    border-radius: 50%;
    border: 35px solid rgba(233,131,61,0.10);
}

.course-logo {
    position: relative;
    z-index: 2;
    max-width: 82%;
    height: 72px;
    padding: 8px 16px;
    border-radius: 14px;
    background: white;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 10px 24px rgba(45, 96, 126, 0.15);
}

.course-logo img {
    max-width: 100%;
    max-height: 100%;
    object-fit: contain;
    display: block;
}

.course-icon {
    position: relative;
    z-index: 2;
    width: 54px;
    height: 54px;
    border-radius: 16px;
    background: white;
    color: #2d607e;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 25px;
    box-shadow: 0 10px 24px rgba(45, 96, 126, 0.15);
}

.course-meta {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 8px;
}

.course-status {
    flex: 0 0 auto;
    background: #e7f6ee;
    color: #198754;
    border-radius: 30px;
    padding: 4px 8px;
    font-size: 0.64rem;
    font-weight: 700;
    white-space: nowrap;
}

.course-body {
    padding: 14px;
}

.course-code {
    color: #234d68;
    font-size: 0.72rem;
    font-weight: 800;
    letter-spacing: 1px;
}

.course-title {
    font-size: .98rem;
    font-weight: 750;
    margin-bottom: 10px;
}

.course-description {
    color: #6b7280;
    font-size: 0.76rem;
    line-height: 1.5;
    min-height: 44px;
}

.course-footer {
    margin-top: 14px;
}


/* ================================================================
   ÁREA DE ESTUDO
================================================================ */

.action-card {
    height: 100%;
    padding: 15px;
    border-radius: 14px;
    background: white;
    border: 1px solid #edf0f5;
    box-shadow: 0 8px 25px rgba(20, 30, 50, 0.04);
    transition: transform 0.25s ease, box-shadow 0.25s ease, border-color 0.25s ease;
    animation: dashboardRiseIn .55s cubic-bezier(.2, .75, .25, 1) both;
}

.action-card:hover {
    transform: translateY(-4px);
    border-color: #bdd8e5;
    box-shadow: 0 14px 30px rgba(45, 96, 126, 0.10);
}

.client-dashboard .row > [class*="col"]:nth-child(2) :is(.stat-card, .course-card, .action-card) { animation-delay: 70ms; }
.client-dashboard .row > [class*="col"]:nth-child(3) :is(.stat-card, .course-card, .action-card) { animation-delay: 140ms; }
.client-dashboard .row > [class*="col"]:nth-child(4) :is(.stat-card, .course-card, .action-card) { animation-delay: 210ms; }
.client-dashboard .row > [class*="col"]:nth-child(5) :is(.course-card, .action-card) { animation-delay: 280ms; }
.client-dashboard .row > [class*="col"]:nth-child(6) :is(.course-card, .action-card) { animation-delay: 350ms; }

@keyframes dashboardRiseIn {
    from { opacity: 0; transform: translateY(12px); }
    to { opacity: 1; transform: translateY(0); }
}

@media (prefers-reduced-motion: reduce) {
    .client-dashboard *,
    .client-dashboard *::before,
    .client-dashboard *::after {
        animation-duration: 0.01ms !important;
        animation-iteration-count: 1 !important;
        scroll-behavior: auto !important;
        transition-duration: 0.01ms !important;
    }
}

.action-icon {
    width: 40px;
    height: 40px;
    border-radius: 12px;
    background: #eaf4f8;
    color: #234d68;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 18px;
    margin-bottom: 10px;
}

.action-card h4 {
    font-size: .94rem;
    font-weight: 750;
}

.action-card p {
    color: #6b7280;
    font-size: .76rem;
    line-height: 1.5;
    min-height: 38px;
}


/* ================================================================
   EMPTY STATE
================================================================ */

.empty-state {
    text-align: center;
    background: white;
    border-radius: 20px;
    padding: 70px 20px;
    border: 1px solid #edf0f5;
}

.empty-icon {
    width: 80px;
    height: 80px;
    border-radius: 50%;
    background: #eaf4f8;
    color: #234d68;
    display: flex;
    align-items: center;
    justify-content: center;
    margin: 0 auto 20px;
    font-size: 35px;
}


/* ================================================================
   SKELETON
================================================================ */

.skeleton-card {
    min-height: 275px;
}

.skeleton {
    background: linear-gradient(
        90deg,
        #f0f2f5,
        #e5e7eb,
        #f0f2f5
    );
    background-size: 200% 100%;
    animation: skeleton-loading 1.5s infinite;
}

.skeleton-image {
    height: 108px;
}

.skeleton-title {
    height: 22px;
    width: 70%;
    border-radius: 6px;
    margin-bottom: 18px;
}

.skeleton-line {
    height: 13px;
    width: 100%;
    border-radius: 5px;
    margin-bottom: 10px;
}

.skeleton-line.short {
    width: 65%;
}

@keyframes skeleton-loading {
    0% {
        background-position: 200% 0;
    }

    100% {
        background-position: -200% 0;
    }
}


/* ================================================================
   FOOTER
================================================================ */

.dashboard-footer {
    background: white;
    border-top: 1px solid #edf0f5;
    padding: 25px 0;
    color: #6b7280;
    font-size: 0.85rem;
}


/* ================================================================
   RESPONSIVO
================================================================ */

@media (max-width: 768px) {

    .welcome-card {
        padding: 22px 18px;
        border-radius: 18px;
    }

    .welcome-title {
        font-size: 2rem;
    }

    .dashboard-overview-grid.has-subscription {
        grid-template-columns: minmax(0, 1fr);
    }

    .subscription-dashboard-card {
        padding: 14px;
    }

    .subscription-bottom-row {
        align-items: flex-start;
        flex-direction: column;
    }

    .section-heading {
        align-items: start;
        flex-direction: column;
    }

    main {
        padding-left: 15px !important;
        padding-right: 15px !important;
    }

}

@media (min-width: 769px) and (max-width: 1100px) {
    .dashboard-overview-grid.has-subscription {
        grid-template-columns: minmax(0, 1fr);
    }
}


/* ================================================================
   MENU DO PERFIL
================================================================ */

.profile-dropdown {
    position: relative;
}


/* BOTÃO */

.profile-button {
    background: transparent;
    border: 0;
    border-radius: 12px;
    padding: 5px 10px 5px 5px;
    transition: 0.2s ease;
}

.profile-button:hover {
    background: #f1f7fa;
}


/* MENU */

.profile-menu {
    position: absolute;
    top: calc(100% + 10px);
    right: 0;
    width: 210px;
    background: #ffffff;
    border: 1px solid #edf0f5;
    border-radius: 14px;
    padding: 8px;
    z-index: 9999;
    animation: profileMenuIn 0.18s ease;
}


/* ITENS */

.profile-menu-item {
    width: 100%;
    display: flex;
    align-items: center;
    padding: 11px 12px;
    border-radius: 9px;
    border: 0;
    background: transparent;
    color: #374151;
    text-decoration: none;
    font-size: 0.92rem;
    text-align: left;
    cursor: pointer;
    transition: 0.2s ease;
}

.profile-menu-item:hover {
    background: #f1f7fa;
    color: #234d68;
}


/* DIVISOR */

.profile-divider {
    height: 1px;
    background: #edf0f5;
    margin: 6px 4px;
}


/* LOGOUT */

.logout-item {
    color: #dc3545;
}

.logout-item:hover {
    background: #fff1f2;
    color: #dc3545;
}


/* ANIMAÇÃO */

@keyframes profileMenuIn {

    from {
        opacity: 0;
        transform: translateY(-6px);
    }

    to {
        opacity: 1;
        transform: translateY(0);
    }

}
</style>

