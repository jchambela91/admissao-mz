<script setup>
import { ref, computed, onMounted } from "vue";
import { useRoute, useRouter } from "vue-router";
import api from "../../services/api.js";
import logoAdmissao from "../../assets/logo-admissao.jpeg";

const route = useRoute();
const router = useRouter();

const course = ref(null);
const subjects = ref([]);

const loading = ref(true);
const loadingSubjects = ref(false);
const error = ref("");
const subjectError = ref("");

/*
|--------------------------------------------------------------------------
| ID DO CURSO
|--------------------------------------------------------------------------
*/
const courseId = route.params.id;

const courseUniversityLabel = computed(() =>
    course.value?.university?.short_name ||
    course.value?.university?.name ||
    "ADMISSÃO MZ"
);

const facultyLocation = computed(() => {
    const stored = String(
        course.value?.faculty?.location || ""
    ).trim();

    if (stored) return stored;

    const name = String(course.value?.faculty?.name || "");
    const known = [
        "Chibuto",
        "Inhambane",
        "Quelimane",
        "Vilankulo",
        "Maputo",
        "Beira",
        "Nampula"
    ];

    const fromName = known.find((place) =>
        name.toLowerCase().includes(place.toLowerCase())
    );

    if (fromName) return fromName;

    const university = String(
        course.value?.university?.short_name || ""
    ).toUpperCase();

    return ["UEM", "UP"].includes(university) ? "Maputo" : "";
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

const getSubjectWeight = (item) => {
    const courseRelation = Array.isArray(item.courses)
        ? item.courses.find((courseItem) => Number(courseItem.id) === Number(courseId))
        : null;

    return Number(
        item.weight ??
        item.CourseSubject?.weight ??
        item.courseSubjects?.[0]?.weight ??
        courseRelation?.CourseSubject?.weight ??
        50
    );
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
        name: "ClientExams",
        query: {
            course: courseId,
            subject: subject.id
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
                    <img :src="logoAdmissao" alt="Admissão MZ" class="detail-brand-logo">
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

                            <span
                                v-if="facultyLocation"
                                class="meta-item"
                            >
                                <i class="bi bi-geo-alt-fill"></i>
                                {{ facultyLocation }}
                            </span>

                        </div>

                    </div>

                    <div class="course-hero-year">
                        <h2>{{ courseUniversityLabel }} — ano lectivo 2027</h2>
                        <p v-if="course.description">{{ course.description }}</p>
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
                 DISCIPLINAS
            ====================================================== -->

            <section>

                <div class="section-header">

                    <div>

                        <h2>
                            Disciplinas do curso
                        </h2>

                    </div>

                    <div class="subject-counter">
                        {{ subjects.length }}
                        {{ subjects.length === 1
                            ? "disciplina"
                            : "disciplinas"
                        }}
                    </div>

                </div>


                <!-- LOADING DISCIPLINAS -->

                <div
                    v-if="loadingSubjects"
                    class="row g-3"
                >

                    <div
                        v-for="n in 6"
                        :key="n"
                        class="col-xl-3 col-lg-4 col-md-6"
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


                <!-- LISTA DE DISCIPLINAS -->

                <div
                    v-else
                    class="row g-3"
                >

                    <div
                        v-for="(item, index) in subjects"
                        :key="item.id || getSubject(item).id"
                        class="col-xl-3 col-lg-4 col-md-6"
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

                            <span class="subject-weight">{{ getSubjectWeight(item) }}% do peso</span>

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
                        class="btn btn-light btn-sm px-3"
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
.detail-brand-logo { display: block; width: 130px; height: 58px; object-fit: contain; }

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
    background: #eaf4f8;
    color: #2d607e;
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
    color: #2d607e;
    padding: 0;
    font-weight: 600;
}


/* ================================================================
   COURSE HERO
================================================================ */

.course-hero {
    position: relative;
    overflow: hidden;
    min-height: 190px;
    border-radius: 26px;
    padding: 26px 32px;
    color: white;
    background:
        linear-gradient(
            135deg,
            #2d607e,
            #2144a8 60%,
            #172554
        );
    box-shadow: 0 20px 50px rgba(45, 96, 126, 0.18);
}

.course-hero-content {
    position: relative;
    z-index: 3;
    display: flex;
    align-items: center;
    gap: 22px;
}

.course-hero-icon {
    width: 78px;
    height: 78px;
    min-width: 78px;
    border-radius: 22px;
    background: rgba(255,255,255,0.13);
    border: 1px solid rgba(255,255,255,0.25);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 36px;
    backdrop-filter: blur(8px);
}

.course-label {
    font-size: 0.73rem;
    font-weight: 800;
    letter-spacing: 2px;
    opacity: 0.75;
    margin-bottom: 10px;
}

.course-hero-info {
    flex: 1;
    min-width: 0;
}

.course-hero h1 {
    font-size: clamp(1.65rem, 3vw, 2.35rem);
    font-weight: 800;
    margin-bottom: 12px;
}

.course-hero-year {
    max-width: 380px;
    margin-left: auto;
    padding: 14px 18px;
    border-radius: 16px;
    background: #fff;
    border: 1px solid #cfe3ec;
    box-shadow: 0 6px 18px rgba(35, 77, 104, 0.08);
}

.course-year-kicker {
    display: block;
    margin-bottom: 4px;
    color: #2d607e;
    font-size: 0.66rem;
    font-weight: 800;
    letter-spacing: 1.2px;
}

.course-hero-year h2 {
    margin: 0 0 5px;
    color: #1c3d52;
    font-size: 1.05rem;
    font-weight: 800;
}

.course-hero-year p {
    margin: 0;
    color: #5b7280;
    font-size: 0.78rem;
    line-height: 1.45;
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
    padding: 20px;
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
    background: #eaf4f8;
    color: #2d607e;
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
    color: #2d607e;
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
    color: #2d607e;
    font-size: 0.8rem;
    font-weight: 700;
    border: 1px solid #e5eaf2;
}


/* ================================================================
   SUBJECT CARD
================================================================ */

.subject-card {
    height: 100%;
    background: white;
    border: 1px solid #edf0f5;
    border-radius: 14px;
    padding: 15px;
    box-shadow: 0 7px 20px rgba(20,30,50,0.04);
    transition: transform 0.25s ease, box-shadow 0.25s ease, border-color 0.25s ease;
    display: flex;
    flex-direction: column;
}

.subject-card:hover {
    transform: translateY(-3px);
    box-shadow: 0 14px 28px rgba(45, 96, 126, 0.11);
    border-color: rgba(45, 96, 126, 0.18);
}

.subject-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 7px;
}

.subject-number {
    font-size: 0.78rem;
    font-weight: 800;
    color: #9ca3af;
}

.required-badge {
    padding: 4px 8px;
    border-radius: 30px;
    background: #fff7df;
    color: #a36b00;
    font-size: 0.68rem;
    font-weight: 700;
}

.subject-icon {
    width: 42px;
    height: 42px;
    border-radius: 12px;
    background: #eaf4f8;
    color: #2d607e;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 19px;
    margin: 11px 0 9px;
}

.subject-content {
    flex: 1;
}

.subject-content h3 {
    font-size: .94rem;
    font-weight: 800;
    margin-bottom: 6px;
}

.subject-content p {
    color: #6b7280;
    font-size: 0.78rem;
    line-height: 1.45;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
}

.subject-footer {
    margin-top: 12px;
}

.study-button {
    width: 100%;
    border: 0;
    border-radius: 9px;
    padding: 8px 10px;
    background: #eaf4f8;
    color: #2d607e;
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-weight: 700;
    transition: 0.2s;
}

.subject-weight { color: #234d68; background: #eaf4f8; border-radius: 999px; padding: 3px 7px; font-size: .64rem; font-weight: 700; }

.study-button:hover {
    background: #2d607e;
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
    background: #eaf4f8;
    color: #2d607e;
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
    position: fixed;
    right: 18px;
    bottom: 16px;
    z-index: 1050;
    width: min(430px, calc(100vw - 36px));
    border-radius: 14px;
    padding: 12px 16px;
    display: flex;
    align-items: center;
    gap: 12px;
    color: white;
    background: linear-gradient(
        135deg,
        #2d607e,
        #234d68
    );
    box-shadow: 0 10px 26px rgba(45, 96, 126, .22);
}

.cta-content h3 {
    margin: 0 0 2px;
    font-size: 1rem;
    font-weight: 800;
}

.cta-content p {
    margin: 0;
    font-size: .8rem;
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

    .course-hero-year {
        width: 100%;
        max-width: none;
        margin-left: 0;
    }

    .section-header {
        align-items: flex-start;
        flex-direction: column;
    }

    .study-cta {
        position: static;
        width: 100%;
        margin-top: 24px;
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
