<script setup>
import { ref, computed, onMounted,onBeforeUnmount} from "vue";
import { useRouter } from "vue-router";
import api from "../../services/api.js";
import { useClientAuthStore } from "../../stores/clientAuthStore.js";

const router = useRouter();
const clientAuthStore = useClientAuthStore();

const universities = ref([]);
const subjects = ref([]);
const loading = ref(true);
const error = ref("");

const profileMenuOpen = ref(false);

const toggleProfileMenu = () => {
    profileMenuOpen.value = !profileMenuOpen.value;
};

const closeProfileMenu = () => {
    profileMenuOpen.value = false;
};

const handleClickOutside = (event) => {
        const dropdown = event.target.closest(".profile-dropdown");

    if (!dropdown) {
        closeProfileMenu();
    }
};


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
     
const openSubjects = () => {
    // O percurso é Universidade → Faculdade →
    // Curso → Disciplinas: levamos o aluno à
    // lista de universidades para escolher.
    document
        .getElementById("courses-section")
        ?.scrollIntoView({ behavior: "smooth" });
};

const openResults = () => {
    // Os resultados ficam no histórico de
    // tentativas dentro da área de exames.
    router.push({ name: "ClientExams" });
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

const logout = async () => {
    const confirmed = window.confirm(
        "Deseja realmente terminar a sessão?"
    );


    if (!confirmed) {
        return;
    }
    try {
        clientAuthStore.logout();
        await router.replace({name: "ClientLogin"});
    } catch (error){
        console.error(
            "Erro ao terminar sessão:",
            error
        );
    }
};


onMounted(async () => {
        document.addEventListener(
        "click",
        handleClickOutside
    );
    try {
        if (!clientAuthStore.client && clientAuthStore.token) {
            await clientAuthStore.getMe();
        }

        await Promise.all([
            loadUniversities(),
            loadSubjects(),
            loadAttempts()
        ]);
    } catch (err) {
        console.error(err);
    }
});

onBeforeUnmount(() => {
    document.removeEventListener(
        "click",
        handleClickOutside
    );
});
</script>

<template>
    <div class="client-dashboard">

        <!-- =========================================================
             NAVBAR
        ========================================================== -->
        <nav class="navbar navbar-expand-lg bg-white border-bottom shadow-sm">
            <div class="container-fluid px-4">

                <router-link
                    to="/client/dashboard"
                    class="navbar-brand fw-bold text-primary"
                >
                    <i class="bi bi-mortarboard-fill me-2"></i>
                    Admissão Mz
                </router-link>

                <div class="d-flex align-items-center gap-3">

                    <button
                        class="btn btn-light rounded-circle notification-btn"
                        title="Notificações"
                    >
                        <i class="bi bi-bell"></i>
                    </button>
                    

<!-- PERFIL DO CLIENTE -->

<div class="profile-dropdown position-relative">

    <!-- BOTÃO DO PERFIL -->

    <button
        type="button"
        class="btn btn-light border-0 profile-button d-flex align-items-center gap-2"
        @click.stop="toggleProfileMenu"
    >

        <!-- AVATAR -->

        <div
            class="rounded-circle bg-primary text-white d-flex align-items-center justify-content-center"
            style="width:40px;height:40px;"
        >
            <i class="bi bi-person-fill"></i>
        </div>

        <!-- NOME -->

        <div class="text-start d-none d-md-block">

            <div class="fw-semibold">
                {{ clientAuthStore.client?.name || "Aluno" }}
            </div>

            <small class="text-muted">
                Minha conta
            </small>

        </div>

        <!-- SETA -->

        <i
            class="bi"
            :class="
                profileMenuOpen
                    ? 'bi-chevron-up'
                    : 'bi-chevron-down'
            "
        ></i>

    </button>


    <!-- MENU -->

    <div
        v-if="profileMenuOpen"
        class="profile-menu shadow"
        @click.stop
    >

        <!-- PERFIL -->

        <RouterLink
            class="profile-menu-item"
            :to="{ name: 'ClientProfile' }"
            @click="closeProfileMenu"
        >

            <i class="bi bi-person me-2"></i>

            Meu perfil

        </RouterLink>


        <div class="profile-divider"></div>


        <!-- LOGOUT -->

        <button
            type="button"
            class="profile-menu-item logout-item"
            @click="logout"
        >

            <i class="bi bi-box-arrow-right me-2"></i>

            Terminar sessão

        </button>

    </div>

</div>





                </div>
            </div>
        </nav>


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
                                class="btn btn-light btn-lg px-4"
                                @click="document.getElementById('courses-section')?.scrollIntoView({ behavior: 'smooth' })"
                            >
                                <i class="bi bi-book me-2"></i>
                                Explorar universidades
                            </button>

                            <button
                                class="btn btn-outline-light btn-lg px-4"
                                @click="openProfile"
                            >
                                <i class="bi bi-person me-2"></i>
                                Meu perfil
                            </button>

                        </div>

                    </div>

                    <div class="col-lg-4 d-none d-lg-flex justify-content-center">

                        <div class="hero-illustration">

                            <div class="floating-icon icon-book">
                                <i class="bi bi-book-half"></i>
                            </div>

                            <div class="floating-icon icon-award">
                                <i class="bi bi-award-fill"></i>
                            </div>

                            <div class="floating-icon icon-pencil">
                                <i class="bi bi-pencil-fill"></i>
                            </div>

                            <div class="student-circle">
                                <i class="bi bi-mortarboard-fill"></i>
                            </div>

                        </div>

                    </div>

                </div>

            </section>


            <!-- =====================================================
                 ESTATÍSTICAS
            ====================================================== -->
            <section class="row g-4 mb-5">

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
                    class="row g-4"
                >

                    <div
                        v-for="n in 6"
                        :key="n"
                        class="col-xl-4 col-lg-6"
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
                    class="row g-4"
                >

                    <div
                        v-for="university in universities"
                        :key="university.id"
                        class="col-xl-4 col-lg-6"
                    >

                        <article class="course-card">

                            <!-- imagem/ilustração -->
                            <div class="course-cover">

                                <div class="course-pattern"></div>

                                <div class="course-icon">
                                    <i class="bi bi-buildings-fill"></i>
                                </div>

                                <span class="course-status">
                                    <i class="bi bi-check-circle-fill me-1"></i>
                                    Disponível
                                </span>

                            </div>


                            <!-- conteúdo -->
                            <div class="course-body">

                                <div class="course-code">
                                    {{ university.short_name || "UNIVERSIDADE" }}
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
            <section class="mt-5">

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


                <div class="row g-4">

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
    background: #f6f8fc;
    color: #1f2937;
}


/* ================================================================
   NAVBAR
================================================================ */

.navbar {
    min-height: 72px;
}

.navbar-brand {
    font-size: 1.25rem;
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
    background: #0d6efd;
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
    border-radius: 24px;
    padding: 42px;
    color: white;
    background:
        linear-gradient(
            135deg,
            #0d6efd 0%,
            #2144a8 55%,
            #172554 100%
        );
    box-shadow: 0 18px 45px rgba(13, 110, 253, 0.20);
}

.welcome-card::before {
    content: "";
    position: absolute;
    width: 350px;
    height: 350px;
    border-radius: 50%;
    background: rgba(255,255,255,0.06);
    right: -100px;
    top: -150px;
}

.welcome-card::after {
    content: "";
    position: absolute;
    width: 220px;
    height: 220px;
    border-radius: 50%;
    background: rgba(255,255,255,0.05);
    left: 40%;
    bottom: -160px;
}

.welcome-badge {
    display: inline-block;
    padding: 7px 14px;
    border-radius: 30px;
    background: rgba(255,255,255,0.14);
    font-size: 0.85rem;
}

.welcome-title {
    font-size: clamp(2rem, 4vw, 3rem);
    font-weight: 800;
}

.welcome-text {
    max-width: 680px;
    font-size: 1.05rem;
    opacity: 0.88;
    line-height: 1.7;
}


/* ================================================================
   HERO ILUSTRAÇÃO
================================================================ */

.hero-illustration {
    position: relative;
    width: 250px;
    height: 250px;
}

.student-circle {
    position: absolute;
    width: 150px;
    height: 150px;
    border-radius: 50%;
    background: rgba(255,255,255,0.13);
    border: 1px solid rgba(255,255,255,0.25);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 70px;
    top: 50px;
    left: 50px;
}

.floating-icon {
    position: absolute;
    width: 58px;
    height: 58px;
    border-radius: 16px;
    background: white;
    color: #0d6efd;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 25px;
    box-shadow: 0 12px 30px rgba(0,0,0,0.18);
}

.icon-book {
    top: 15px;
    left: 20px;
}

.icon-award {
    top: 25px;
    right: 10px;
}

.icon-pencil {
    bottom: 15px;
    left: 30px;
}


/* ================================================================
   ESTATÍSTICAS
================================================================ */

.stat-card {
    background: white;
    border-radius: 18px;
    padding: 22px;
    display: flex;
    align-items: center;
    gap: 17px;
    border: 1px solid #edf0f5;
    box-shadow: 0 6px 20px rgba(20, 30, 50, 0.04);
    transition: 0.25s ease;
}

.stat-card:hover {
    transform: translateY(-3px);
    box-shadow: 0 12px 28px rgba(20, 30, 50, 0.08);
}

.stat-icon {
    width: 55px;
    height: 55px;
    min-width: 55px;
    border-radius: 15px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 24px;
}

.stat-label {
    color: #6b7280;
    font-size: 0.82rem;
}

.stat-value {
    font-size: 1.8rem;
    font-weight: 800;
    margin-top: 2px;
}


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
    color: #0d6efd;
}

.section-title {
    margin-top: 4px;
    margin-bottom: 5px;
    font-size: 1.8rem;
    font-weight: 800;
}


/* ================================================================
   CURSOS
================================================================ */

.course-card {
    height: 100%;
    background: white;
    border-radius: 20px;
    overflow: hidden;
    border: 1px solid #edf0f5;
    box-shadow: 0 8px 25px rgba(20, 30, 50, 0.05);
    transition: all 0.25s ease;
}

.course-card:hover {
    transform: translateY(-6px);
    box-shadow: 0 18px 38px rgba(20, 30, 50, 0.10);
}

.course-cover {
    height: 170px;
    position: relative;
    overflow: hidden;
    background:
        linear-gradient(
            135deg,
            #e8f1ff,
            #dce8ff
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
    border: 35px solid rgba(13,110,253,0.08);
}

.course-icon {
    position: relative;
    z-index: 2;
    width: 80px;
    height: 80px;
    border-radius: 24px;
    background: white;
    color: #0d6efd;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 36px;
    box-shadow: 0 12px 30px rgba(13,110,253,0.14);
}

.course-status {
    position: absolute;
    top: 14px;
    right: 14px;
    z-index: 3;
    background: white;
    color: #198754;
    border-radius: 30px;
    padding: 6px 10px;
    font-size: 0.72rem;
    font-weight: 700;
}

.course-body {
    padding: 24px;
}

.course-code {
    color: #0d6efd;
    font-size: 0.72rem;
    font-weight: 800;
    letter-spacing: 1px;
    margin-bottom: 8px;
}

.course-title {
    font-size: 1.2rem;
    font-weight: 750;
    margin-bottom: 10px;
}

.course-description {
    color: #6b7280;
    font-size: 0.9rem;
    line-height: 1.6;
    min-height: 70px;
}

.course-footer {
    margin-top: 20px;
}


/* ================================================================
   ÁREA DE ESTUDO
================================================================ */

.action-card {
    height: 100%;
    padding: 28px;
    border-radius: 20px;
    background: white;
    border: 1px solid #edf0f5;
    box-shadow: 0 8px 25px rgba(20, 30, 50, 0.04);
    transition: 0.25s ease;
}

.action-card:hover {
    transform: translateY(-4px);
}

.action-icon {
    width: 58px;
    height: 58px;
    border-radius: 16px;
    background: #e8f1ff;
    color: #0d6efd;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 25px;
    margin-bottom: 20px;
}

.action-card h4 {
    font-weight: 750;
}

.action-card p {
    color: #6b7280;
    line-height: 1.6;
    min-height: 50px;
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
    background: #e8f1ff;
    color: #0d6efd;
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
    min-height: 380px;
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
    height: 170px;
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
        padding: 28px 22px;
        border-radius: 18px;
    }

    .welcome-title {
        font-size: 2rem;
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
    background: #f1f4f9;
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
    background: #f3f6fb;
    color: #0d6efd;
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

