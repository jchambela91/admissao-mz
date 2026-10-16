<script setup>
import { ref, computed, onMounted } from "vue";
import { useRoute, useRouter } from "vue-router";
import api from "../../services/api.js";

const route = useRoute();
const router = useRouter();

const course = ref(null);
const subjects = ref([]);

const loading = ref(true);
const loadingSubjects = ref(false);
const error = ref("");
const subjectError = ref("");

const search = ref("");

/*
|--------------------------------------------------------------------------
| ID DO CURSO
|--------------------------------------------------------------------------
*/
const courseId = route.params.id;

/*
|--------------------------------------------------------------------------
| DISCIPLINAS FILTRADAS
|--------------------------------------------------------------------------
*/
const filteredSubjects = computed(() => {
    const term = search.value.trim().toLowerCase();

    if (!term) {
        return subjects.value;
    }

    return subjects.value.filter((item) => {
        const subject = item.Subject || item.subject || item;

        return (
            subject.name?.toLowerCase().includes(term) ||
            subject.description?.toLowerCase().includes(term)
        );
    });
});

/*
|--------------------------------------------------------------------------
| CARREGAR CURSO
|--------------------------------------------------------------------------
*/
const loadCourse = async () => {
    loading.value = true;
    error.value = "";

    try {
        const response = await api.get(`/courses/${courseId}`);

        if (response.data?.course) {
            course.value = response.data.course;
        } else if (response.data?.data) {
            course.value = response.data.data;
        } else {
            course.value = response.data;
        }

    } catch (err) {
        console.error("Erro ao carregar curso:", err);

        error.value =
            err.response?.data?.message ||
            "Não foi possível carregar as informações do curso.";
    } finally {
        loading.value = false;
    }
};

/*
|--------------------------------------------------------------------------
| CARREGAR DISCIPLINAS
|--------------------------------------------------------------------------
*/
const loadSubjects = async () => {
    loadingSubjects.value = true;
    subjectError.value = "";

    try {
        const response = await api.get(
            `/subjects/course/${courseId}`
        );

        if (Array.isArray(response.data)) {
            subjects.value = response.data;
        } else if (Array.isArray(response.data?.subjects)) {
            subjects.value = response.data.subjects;
        } else if (Array.isArray(response.data?.data)) {
            subjects.value = response.data.data;
        } else {
            subjects.value = [];
        }

    } catch (err) {
        console.error("Erro ao carregar disciplinas:", err);

        subjectError.value =
            err.response?.data?.message ||
            "Não foi possível carregar as disciplinas.";

        subjects.value = [];
    } finally {
        loadingSubjects.value = false;
    }
};

/*
|--------------------------------------------------------------------------
| NOME DA DISCIPLINA
|--------------------------------------------------------------------------
*/
const getSubject = (item) => {
    return item.Subject || item.subject || item;
};

/*
|--------------------------------------------------------------------------
| DISCIPLINA OBRIGATÓRIA
|--------------------------------------------------------------------------
*/
const isRequired = (item) => {
    if (item.required === undefined) {
        return true;
    }

    return Boolean(item.required);
};

/*
|--------------------------------------------------------------------------
| VOLTAR
|--------------------------------------------------------------------------
*/
const goBack = () => {
    router.push({
        name: "ClientDashboard"
    });
};

/*
|--------------------------------------------------------------------------
| ESTUDAR DISCIPLINA
|--------------------------------------------------------------------------
*/
const openSubject = (item) => {
    const subject = getSubject(item);

    router.push({
        name: "ClientSubjectDetails",
        params: {
            id: subject.id
        },
        query: {
            course: courseId
        }
    });
};

/*
|--------------------------------------------------------------------------
| INICIALIZAÇÃO
|--------------------------------------------------------------------------
*/
onMounted(async () => {
    await loadCourse();
    await loadSubjects();
});
</script>


<template>

    <div class="course-page">

        <!-- =========================================================
             NAVBAR
        ========================================================== -->

        <nav class="navbar navbar-expand-lg bg-white border-bottom shadow-sm">

            <div class="container-fluid px-4">

                <button
                    class="btn btn-light back-button me-3"
                    @click="goBack"
                >
                    <i class="bi bi-arrow-left"></i>
                </button>

                <router-link
                    to="/client/dashboard"
                    class="navbar-brand fw-bold text-primary"
                >
                    <i class="bi bi-mortarboard-fill me-2"></i>
                    Admissão Mz
                </router-link>

                <div class="ms-auto">

                    <router-link
                        :to="{ name: 'ClientProfile' }"
                        class="profile-link"
                    >
                        <span class="profile-icon">
                            <i class="bi bi-person"></i>
                        </span>

                        <span class="d-none d-md-inline">
                            Meu perfil
                        </span>
                    </router-link>

                </div>

            </div>

        </nav>


        <!-- =========================================================
             LOADING CURSO
        ========================================================== -->

        <div
            v-if="loading"
            class="container py-5"
        >

            <div class="loading-course">

                <div class="skeleton skeleton-small"></div>

                <div class="skeleton skeleton-heading"></div>

                <div class="skeleton skeleton-text"></div>

                <div class="skeleton skeleton-text short"></div>

            </div>

        </div>


        <!-- =========================================================
             ERRO
        ========================================================== -->

        <div
            v-else-if="error"
            class="container py-5"
        >

            <div class="error-box">

                <div class="error-icon">
                    <i class="bi bi-exclamation-triangle"></i>
                </div>

                <h3>
                    Ocorreu um problema
                </h3>

                <p>
                    {{ error }}
                </p>

                <div class="d-flex justify-content-center gap-2">

                    <button
                        class="btn btn-primary"
                        @click="loadCourse"
                    >
                        <i class="bi bi-arrow-clockwise me-1"></i>
                        Tentar novamente
                    </button>

                    <button
                        class="btn btn-outline-secondary"
                        @click="goBack"
                    >
                        Voltar
                    </button>

                </div>

            </div>

        </div>


        <!-- =========================================================
             CONTEÚDO
        ========================================================== -->

        <main
            v-else-if="course"
            class="container-fluid px-4 py-4"
        >

            <!-- =====================================================
                 BREADCRUMB
            ====================================================== -->

            <div class="breadcrumb-area mb-4">

                <button
                    class="breadcrumb-link"
                    @click="goBack"
                >
                    Cursos
                </button>

                <i class="bi bi-chevron-right"></i>

                <span>
                    {{ course.name }}
                </span>

            </div>


            <!-- =====================================================
                 HERO DO CURSO
            ====================================================== -->

            <section class="course-hero mb-5">

                <div class="course-hero-content">

                    <div class="course-hero-icon">
                        <i class="bi bi-mortarboard-fill"></i>
                    </div>

                    <div class="course-hero-info">

                        <div class="course-label">
                            CURSO DE PREPARAÇÃO
                        </div>

                        <h1>
                            {{ course.name }}
                        </h1>

                        <div class="course-meta">

                            <span
                                v-if="course.short_name"
                                class="meta-item"
                            >
                                <i class="bi bi-bookmark"></i>
                                {{ course.short_name }}
                            </span>

                            <span class="meta-item">
                                <i class="bi bi-journal-bookmark"></i>
                                {{ subjects.length }}
                                {{ subjects.length === 1
                                    ? "disciplina"
                                    : "disciplinas"
                                }}
                            </span>

                            <span class="meta-item status">
                                <i class="bi bi-check-circle-fill"></i>
                                Curso disponível
                            </span>

                        </div>

                    </div>

                </div>

                <div class="hero-decoration">

                    <div class="circle circle-one"></div>
                    <div class="circle circle-two"></div>

                    <i class="bi bi-lightbulb-fill bulb"></i>
                    <i class="bi bi-book-half book"></i>

                </div>

            </section>


            <!-- =====================================================
                 DESCRIÇÃO
            ====================================================== -->

            <section class="row g-4 mb-5">

                <div class="col-lg-8">

                    <div class="content-card">

                        <div class="card-heading">

                            <div class="heading-icon">
                                <i class="bi bi-info-circle"></i>
                            </div>

                            <div>

                                <h3>
                                    Sobre este curso
                                </h3>

                                <p>
                                    Conheça os detalhes da sua preparação.
                                </p>

                            </div>

                        </div>

                        <div class="description-content">

                            <p v-if="course.description">
                                {{ course.description }}
                            </p>

                            <p
                                v-else
                                class="text-muted"
                            >
                                Este curso foi disponibilizado para
                                preparação dos estudantes. Consulte as
                                disciplinas abaixo para iniciar os seus
                                estudos.
                            </p>

                        </div>

                    </div>

                </div>


                <!-- RESUMO -->
                <div class="col-lg-4">

                    <div class="summary-card">

                        <div class="summary-title">
                            <i class="bi bi-bar-chart-fill me-2"></i>
                            Resumo
                        </div>

                        <div class="summary-item">

                            <span>
                                Disciplinas
                            </span>

                            <strong>
                                {{ subjects.length }}
                            </strong>

                        </div>

                        <div class="summary-item">

                            <span>
                                Curso
                            </span>

                            <strong>
                                {{ course.short_name || "Ativo" }}
                            </strong>

                        </div>

                        <div class="summary-item">

                            <span>
                                Estado
                            </span>

                            <span class="active-status">
                                <i class="bi bi-circle-fill"></i>
                                Disponível
                            </span>

                        </div>

                    </div>

                </div>

            </section>


            <!-- =====================================================
                 DISCIPLINAS
            ====================================================== -->

            <section>

                <div class="section-header">

                    <div>

                        <div class="section-kicker">
                            CONTEÚDO PROGRAMÁTICO
                        </div>

                        <h2>
                            Disciplinas do curso
                        </h2>

                        <p>
                            Escolha uma disciplina para começar a estudar.
                        </p>

                    </div>

                    <div class="subject-counter">
                        {{ subjects.length }}
                        {{ subjects.length === 1
                            ? "disciplina"
                            : "disciplinas"
                        }}
                    </div>

                </div>


                <!-- =================================================
                     PESQUISA
                ================================================== -->

                <div
                    v-if="subjects.length > 0"
                    class="search-box mb-4"
                >

                    <i class="bi bi-search"></i>

                    <input
                        v-model="search"
                        type="text"
                        placeholder="Pesquisar disciplina..."
                    >

                    <button
                        v-if="search"
                        class="clear-search"
                        @click="search = ''"
                    >
                        <i class="bi bi-x"></i>
                    </button>

                </div>


                <!-- LOADING DISCIPLINAS -->

                <div
                    v-if="loadingSubjects"
                    class="row g-4"
                >

                    <div
                        v-for="n in 6"
                        :key="n"
                        class="col-xl-4 col-lg-6"
                    >

                        <div class="subject-card">

                            <div class="subject-loading-icon"></div>

                            <div class="subject-loading-line"></div>

                            <div class="subject-loading-line small"></div>

                        </div>

                    </div>

                </div>


                <!-- ERRO DISCIPLINAS -->

                <div
                    v-else-if="subjectError"
                    class="alert alert-danger border-0 shadow-sm"
                >

                    <i class="bi bi-exclamation-triangle me-2"></i>

                    {{ subjectError }}

                    <button
                        class="btn btn-sm btn-danger ms-3"
                        @click="loadSubjects"
                    >
                        Tentar novamente
                    </button>

                </div>


                <!-- SEM DISCIPLINAS -->

                <div
                    v-else-if="subjects.length === 0"
                    class="empty-subjects"
                >

                    <div class="empty-subject-icon">
                        <i class="bi bi-journal-x"></i>
                    </div>

                    <h4>
                        Nenhuma disciplina encontrada
                    </h4>

                    <p>
                        Este curso ainda não possui disciplinas associadas.
                    </p>

                </div>


                <!-- PESQUISA SEM RESULTADO -->

                <div
                    v-else-if="filteredSubjects.length === 0"
                    class="empty-subjects"
                >

                    <div class="empty-subject-icon">
                        <i class="bi bi-search"></i>
                    </div>

                    <h4>
                        Nenhuma disciplina encontrada
                    </h4>

                    <p>
                        Não encontramos resultados para
                        <strong>"{{ search }}"</strong>.
                    </p>

                    <button
                        class="btn btn-outline-primary"
                        @click="search = ''"
                    >
                        Limpar pesquisa
                    </button>

                </div>


                <!-- LISTA DE DISCIPLINAS -->

                <div
                    v-else
                    class="row g-4"
                >

                    <div
                        v-for="(item, index) in filteredSubjects"
                        :key="item.id || getSubject(item).id"
                        class="col-xl-4 col-lg-6"
                    >

                        <article class="subject-card">

                            <!-- topo -->

                            <div class="subject-top">

                                <div
                                    class="subject-number"
                                >
                                    {{ String(index + 1).padStart(2, "0") }}
                                </div>

                                <div
                                    v-if="isRequired(item)"
                                    class="required-badge"
                                >
                                    <i class="bi bi-star-fill me-1"></i>
                                    Obrigatória
                                </div>

                            </div>


                            <!-- ícone -->

                            <div class="subject-icon">

                                <i
                                    class="bi"
                                    :class="[
                                        index % 3 === 0
                                            ? 'bi-calculator'
                                            : index % 3 === 1
                                                ? 'bi-book'
                                                : 'bi-lightbulb'
                                    ]"
                                ></i>

                            </div>


                            <!-- conteúdo -->

                            <div class="subject-content">

                                <h3>
                                    {{ getSubject(item).name }}
                                </h3>

                                <p>
                                    {{
                                        getSubject(item).description ||
                                        "Prepare-se para esta disciplina através dos conteúdos e exames disponíveis."
                                    }}
                                </p>

                            </div>


                            <!-- botão -->

                            <div class="subject-footer">

                                <button
                                    class="study-button"
                                    @click="openSubject(item)"
                                >

                                    <span>
                                        Começar estudo
                                    </span>

                                    <i class="bi bi-arrow-right"></i>

                                </button>

                            </div>

                        </article>

                    </div>

                </div>

            </section>


            <!-- =====================================================
                 CTA
            ====================================================== -->

            <section class="study-cta mt-5">

                <div>

                    <div class="cta-icon">
                        <i class="bi bi-rocket-takeoff-fill"></i>
                    </div>

                </div>

                <div class="cta-content">

                    <h3>
                        Está pronto para começar?
                    </h3>

                    <p>
                        Escolha uma disciplina e comece a sua preparação
                        para os exames.
                    </p>

                </div>

                <div class="ms-lg-auto">

                    <button
                        v-if="subjects.length > 0"
                        class="btn btn-light btn-lg px-4"
                        @click="openSubject(subjects[0])"
                    >
                        Começar agora
                        <i class="bi bi-arrow-right ms-2"></i>
                    </button>

                </div>

            </section>

        </main>


        <!-- =========================================================
             FOOTER
        ========================================================== -->

        <footer class="footer">

            <div class="container-fluid px-4">

                <div class="d-flex justify-content-between flex-wrap gap-2">

                    <span>
                        © {{ new Date().getFullYear() }} Admissão Mz
                    </span>

                    <span>
                        Preparação para exames
                    </span>

                </div>

            </div>

        </footer>

    </div>

</template>


<style scoped>

/* ================================================================
   BASE
================================================================ */

.course-page {
    min-height: 100vh;
    background: #f6f8fc;
    color: #1f2937;
}


/* ================================================================
   NAVBAR
================================================================ */

.navbar {
    min-height: 70px;
}

.back-button {
    width: 42px;
    height: 42px;
    border-radius: 12px;
}

.profile-link {
    display: flex;
    align-items: center;
    gap: 8px;
    text-decoration: none;
    color: #374151;
    font-weight: 600;
}

.profile-icon {
    width: 38px;
    height: 38px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    background: #e8f1ff;
    color: #0d6efd;
}


/* ================================================================
   BREADCRUMB
================================================================ */

.breadcrumb-area {
    display: flex;
    align-items: center;
    gap: 10px;
    color: #6b7280;
    font-size: 0.88rem;
}

.breadcrumb-area i {
    font-size: 0.7rem;
}

.breadcrumb-link {
    border: 0;
    background: transparent;
    color: #0d6efd;
    padding: 0;
    font-weight: 600;
}


/* ================================================================
   COURSE HERO
================================================================ */

.course-hero {
    position: relative;
    overflow: hidden;
    min-height: 280px;
    border-radius: 26px;
    padding: 45px;
    color: white;
    background:
        linear-gradient(
            135deg,
            #0d6efd,
            #2144a8 60%,
            #172554
        );
    box-shadow: 0 20px 50px rgba(13,110,253,0.20);
}

.course-hero-content {
    position: relative;
    z-index: 3;
    display: flex;
    align-items: center;
    gap: 30px;
}

.course-hero-icon {
    width: 115px;
    height: 115px;
    min-width: 115px;
    border-radius: 30px;
    background: rgba(255,255,255,0.13);
    border: 1px solid rgba(255,255,255,0.25);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 52px;
    backdrop-filter: blur(8px);
}

.course-label {
    font-size: 0.73rem;
    font-weight: 800;
    letter-spacing: 2px;
    opacity: 0.75;
    margin-bottom: 10px;
}

.course-hero h1 {
    font-size: clamp(2rem, 4vw, 3rem);
    font-weight: 800;
    margin-bottom: 18px;
}

.course-meta {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
}

.meta-item {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 8px 13px;
    border-radius: 30px;
    background: rgba(255,255,255,0.12);
    font-size: 0.82rem;
}

.meta-item.status {
    background: rgba(25,135,84,0.25);
}

.hero-decoration {
    position: absolute;
    inset: 0;
    pointer-events: none;
}

.circle {
    position: absolute;
    border-radius: 50%;
    border: 40px solid rgba(255,255,255,0.05);
}

.circle-one {
    width: 360px;
    height: 360px;
    right: -100px;
    top: -180px;
}

.circle-two {
    width: 260px;
    height: 260px;
    right: 130px;
    bottom: -180px;
}

.bulb,
.book {
    position: absolute;
    font-size: 45px;
    opacity: 0.12;
}

.bulb {
    right: 15%;
    top: 25%;
}

.book {
    right: 7%;
    bottom: 20%;
}


/* ================================================================
   CONTENT CARDS
================================================================ */

.content-card,
.summary-card {
    background: white;
    border: 1px solid #edf0f5;
    border-radius: 20px;
    padding: 28px;
    height: 100%;
    box-shadow: 0 8px 25px rgba(20,30,50,0.04);
}

.card-heading {
    display: flex;
    align-items: center;
    gap: 15px;
    margin-bottom: 25px;
}

.heading-icon {
    width: 50px;
    height: 50px;
    border-radius: 14px;
    background: #e8f1ff;
    color: #0d6efd;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 22px;
}

.card-heading h3 {
    font-size: 1.15rem;
    font-weight: 800;
    margin: 0;
}

.card-heading p {
    margin: 3px 0 0;
    color: #6b7280;
    font-size: 0.82rem;
}

.description-content {
    color: #5b6472;
    line-height: 1.8;
}

.summary-title {
    font-weight: 800;
    font-size: 1.05rem;
    margin-bottom: 15px;
}

.summary-item {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 15px 0;
    border-bottom: 1px solid #edf0f5;
    font-size: 0.88rem;
}

.summary-item:last-child {
    border-bottom: 0;
}

.summary-item span:first-child {
    color: #6b7280;
}

.active-status {
    color: #198754;
    font-weight: 700;
    font-size: 0.78rem;
}

.active-status i {
    font-size: 6px;
    vertical-align: middle;
    margin-right: 4px;
}


/* ================================================================
   SECTION
================================================================ */

.section-header {
    display: flex;
    align-items: end;
    justify-content: space-between;
    gap: 20px;
    margin-bottom: 25px;
}

.section-kicker {
    color: #0d6efd;
    font-size: 0.72rem;
    font-weight: 800;
    letter-spacing: 1.5px;
}

.section-header h2 {
    margin: 5px 0;
    font-weight: 800;
}

.section-header p {
    color: #6b7280;
    margin: 0;
}

.subject-counter {
    padding: 9px 15px;
    border-radius: 30px;
    background: white;
    color: #0d6efd;
    font-size: 0.8rem;
    font-weight: 700;
    border: 1px solid #e5eaf2;
}


/* ================================================================
   SEARCH
================================================================ */

.search-box {
    position: relative;
    max-width: 600px;
}

.search-box > i {
    position: absolute;
    left: 17px;
    top: 50%;
    transform: translateY(-50%);
    color: #9ca3af;
}

.search-box input {
    width: 100%;
    height: 50px;
    border: 1px solid #e1e6ef;
    border-radius: 14px;
    background: white;
    padding: 0 45px;
    outline: none;
    transition: 0.2s;
}

.search-box input:focus {
    border-color: #0d6efd;
    box-shadow: 0 0 0 4px rgba(13,110,253,0.08);
}

.clear-search {
    position: absolute;
    right: 12px;
    top: 50%;
    transform: translateY(-50%);
    border: 0;
    background: #eef2f7;
    width: 30px;
    height: 30px;
    border-radius: 50%;
}


/* ================================================================
   SUBJECT CARD
================================================================ */

.subject-card {
    height: 100%;
    background: white;
    border: 1px solid #edf0f5;
    border-radius: 20px;
    padding: 24px;
    box-shadow: 0 8px 25px rgba(20,30,50,0.04);
    transition: all 0.25s ease;
    display: flex;
    flex-direction: column;
}

.subject-card:hover {
    transform: translateY(-6px);
    box-shadow: 0 18px 38px rgba(20,30,50,0.10);
    border-color: rgba(13,110,253,0.2);
}

.subject-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
}

.subject-number {
    font-size: 0.78rem;
    font-weight: 800;
    color: #9ca3af;
}

.required-badge {
    padding: 6px 10px;
    border-radius: 30px;
    background: #fff7df;
    color: #a36b00;
    font-size: 0.68rem;
    font-weight: 700;
}

.subject-icon {
    width: 62px;
    height: 62px;
    border-radius: 18px;
    background: #e8f1ff;
    color: #0d6efd;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 28px;
    margin: 22px 0 18px;
}

.subject-content {
    flex: 1;
}

.subject-content h3 {
    font-size: 1.12rem;
    font-weight: 800;
    margin-bottom: 10px;
}

.subject-content p {
    color: #6b7280;
    font-size: 0.87rem;
    line-height: 1.65;
}

.subject-footer {
    margin-top: 20px;
}

.study-button {
    width: 100%;
    border: 0;
    border-radius: 12px;
    padding: 12px 15px;
    background: #f0f5ff;
    color: #0d6efd;
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-weight: 700;
    transition: 0.2s;
}

.study-button:hover {
    background: #0d6efd;
    color: white;
}


/* ================================================================
   EMPTY
================================================================ */

.empty-subjects,
.error-box {
    text-align: center;
    background: white;
    border-radius: 20px;
    padding: 65px 20px;
    border: 1px solid #edf0f5;
}

.empty-subject-icon,
.error-icon {
    width: 75px;
    height: 75px;
    border-radius: 50%;
    margin: 0 auto 18px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 30px;
}

.empty-subject-icon {
    background: #e8f1ff;
    color: #0d6efd;
}

.error-icon {
    background: #fff0f0;
    color: #dc3545;
}

.empty-subjects h4,
.error-box h3 {
    font-weight: 800;
}

.empty-subjects p,
.error-box p {
    color: #6b7280;
}


/* ================================================================
   CTA
================================================================ */

.study-cta {
    border-radius: 22px;
    padding: 30px;
    display: flex;
    align-items: center;
    gap: 20px;
    color: white;
    background: linear-gradient(
        135deg,
        #0d6efd,
        #2144a8
    );
    box-shadow: 0 15px 35px rgba(13,110,253,0.18);
}

.cta-icon {
    width: 65px;
    height: 65px;
    border-radius: 18px;
    background: rgba(255,255,255,0.13);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 28px;
}

.cta-content h3 {
    margin: 0 0 5px;
    font-weight: 800;
}

.cta-content p {
    margin: 0;
    opacity: 0.8;
}


/* ================================================================
   SKELETON
================================================================ */

.skeleton {
    background: #e9edf3;
    border-radius: 8px;
    animation: pulse 1.4s infinite ease-in-out;
}

.skeleton-small {
    width: 120px;
    height: 14px;
}

.skeleton-heading {
    width: 55%;
    height: 45px;
    margin: 25px 0 18px;
}

.skeleton-text {
    width: 75%;
    height: 15px;
    margin-bottom: 10px;
}

.skeleton-text.short {
    width: 50%;
}

.loading-course {
    background: white;
    border-radius: 22px;
    padding: 45px;
    min-height: 300px;
}

.subject-loading-icon {
    width: 62px;
    height: 62px;
    background: #edf0f5;
    border-radius: 18px;
    margin-bottom: 20px;
    animation: pulse 1.4s infinite ease-in-out;
}

.subject-loading-line {
    width: 75%;
    height: 18px;
    background: #edf0f5;
    border-radius: 6px;
    margin-bottom: 12px;
}

.subject-loading-line.small {
    width: 50%;
    height: 12px;
}

@keyframes pulse {
    0%, 100% {
        opacity: 0.5;
    }

    50% {
        opacity: 1;
    }
}


/* ================================================================
   FOOTER
================================================================ */

.footer {
    margin-top: 60px;
    padding: 25px 0;
    background: white;
    border-top: 1px solid #edf0f5;
    color: #6b7280;
    font-size: 0.82rem;
}


/* ================================================================
   MOBILE
================================================================ */

@media (max-width: 768px) {

    .course-hero {
        padding: 30px 22px;
    }

    .course-hero-content {
        flex-direction: column;
        align-items: flex-start;
    }

    .course-hero-icon {
        width: 80px;
        height: 80px;
        min-width: 80px;
        font-size: 35px;
        border-radius: 20px;
    }

    .course-hero h1 {
        font-size: 1.8rem;
    }

    .section-header {
        align-items: flex-start;
        flex-direction: column;
    }

    .study-cta {
        align-items: flex-start;
        flex-direction: column;
    }

    .study-cta .ms-lg-auto {
        margin-left: 0 !important;
        width: 100%;
    }

    .study-cta button {
        width: 100%;
    }

}

</style>
