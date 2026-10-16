<script setup>
import { ref, computed, onMounted } from "vue";
import api from "../../services/api.js";

/*
|--------------------------------------------------------------------------
| ESTADO
|--------------------------------------------------------------------------
*/

const universities = ref([]);

const editais = ref([]);

const loading = ref(false);
const error = ref("");

const search = ref("");

const selectedUniversity = ref(null);
const selectedCourse = ref(null);

const courses = ref([]);
const courseSubjects = ref({});

const loadingCourses = ref(false);
const loadingSubjects = ref({});

const showUniversityPanel = ref(false);

/*
|--------------------------------------------------------------------------
| UNIVERSIDADES FILTRADAS
|--------------------------------------------------------------------------
*/

const filteredUniversities = computed(() => {
    const term = search.value.trim().toLowerCase();

    if (!term) {
        return universities.value;
    }

    return universities.value.filter((university) => {
        return (
            university.name?.toLowerCase().includes(term) ||
            university.short_name?.toLowerCase().includes(term) ||
            university.description?.toLowerCase().includes(term)
        );
    });
});

/*
|--------------------------------------------------------------------------
| CARREGAR UNIVERSIDADES
|--------------------------------------------------------------------------
*/

const loadUniversities = async () => {
    loading.value = true;
    error.value = "";

    try {
        const response = await api.get("/universities");

        universities.value =
            response.data.universities || [];
    } catch (err) {
        console.error(
            "Erro ao carregar universidades:",
            err
        );

        error.value =
            err.response?.data?.message ||
            "Não foi possível carregar as universidades.";
    } finally {
        loading.value = false;
    }
};

/*
|--------------------------------------------------------------------------
| EDITAIS (público — PDFs por universidade)
|--------------------------------------------------------------------------
*/

const loadEditais = async () => {
    try {
        const response = await api.get("/editais");

        editais.value =
            response.data.editais || [];
    } catch (err) {
        console.error(
            "Erro ao carregar editais:",
            err
        );

        editais.value = [];
    }
};

const editaisOf = (universityId) =>
    editais.value.filter(
        edital =>
            edital.university_id === universityId
    );

const editalUrl = (edital) => {
    const base = (api.defaults.baseURL || "")
        .replace(/\/api\/?$/, "");

    // /uploads/editais/* é público — abre
    // directamente no navegador, sem token.
    return `${base}/uploads/editais/${edital.file_name}`;
};

/*
|--------------------------------------------------------------------------
| LOGO
|--------------------------------------------------------------------------
*/

const getUniversityLogo = (university) => {
    if (university.logo) {
        return university.logo;
    }

    return null;
};

/*
|--------------------------------------------------------------------------
| WEBSITE
|--------------------------------------------------------------------------
*/

const getWebsite = (website) => {
    if (!website) {
        return null;
    }

    if (
        website.startsWith("http://") ||
        website.startsWith("https://")
    ) {
        return website;
    }

    return `https://${website}`;
};

/*
|--------------------------------------------------------------------------
| ABRIR UNIVERSIDADE
|--------------------------------------------------------------------------
*/

const openUniversity = async (university) => {
    selectedUniversity.value = university;

    selectedCourse.value = null;

    courses.value = [];

    courseSubjects.value = {};

    showUniversityPanel.value = true;

    await loadCourses(university.id);
};

/*
|--------------------------------------------------------------------------
| FECHAR PAINEL
|--------------------------------------------------------------------------
*/

const closeUniversityPanel = () => {
    showUniversityPanel.value = false;

    selectedUniversity.value = null;

    selectedCourse.value = null;

    courses.value = [];

    courseSubjects.value = {};
};

/*
|--------------------------------------------------------------------------
| CARREGAR CURSOS
|--------------------------------------------------------------------------
*/

const loadCourses = async (universityId) => {
    loadingCourses.value = true;

    try {
        const response = await api.get(
            `/courses/university/${universityId}`
        );

        courses.value =
            response.data.courses ||
            response.data.data ||
            [];
    } catch (err) {
        console.error(
            "Erro ao carregar cursos:",
            err
        );

        courses.value = [];
    } finally {
        loadingCourses.value = false;
    }
};

/*
|--------------------------------------------------------------------------
| CARREGAR DISCIPLINAS DE UM CURSO
|--------------------------------------------------------------------------
*/

const loadSubjects = async (course) => {
    /*
     * Se já carregamos as disciplinas anteriormente,
     * não fazemos outra chamada.
     */

    if (
        courseSubjects.value[course.id] !== undefined
    ) {
        selectedCourse.value =
            selectedCourse.value === course.id
                ? null
                : course.id;

        return;
    }

    selectedCourse.value = course.id;

    loadingSubjects.value[course.id] = true;

    try {
        const response = await api.get(
            `/subjects/course/${course.id}`
        );

        courseSubjects.value[course.id] =
            response.data.subjects ||
            response.data.data ||
            [];
    } catch (err) {
        console.error(
            "Erro ao carregar disciplinas:",
            err
        );

        courseSubjects.value[course.id] = [];
    } finally {
        loadingSubjects.value[course.id] = false;
    }
};

/*
|--------------------------------------------------------------------------
| CONTAR DISCIPLINAS
|--------------------------------------------------------------------------
*/

const getSubjectCount = (courseId) => {
    const subjects =
        courseSubjects.value[courseId];

    if (!subjects) {
        return null;
    }

    return subjects.length;
};

/*
|--------------------------------------------------------------------------
| SCROLL PARA O TOPO AO ABRIR PAINEL
|--------------------------------------------------------------------------
*/

const scrollPanelTop = () => {
    const element =
        document.querySelector(".university-panel-content");

    if (element) {
        element.scrollTo({
            top: 0,
            behavior: "smooth"
        });
    }
};

/*
|--------------------------------------------------------------------------
| ESC FECHA O PAINEL
|--------------------------------------------------------------------------
*/

const handleEscape = (event) => {
    if (
        event.key === "Escape" &&
        showUniversityPanel.value
    ) {
        closeUniversityPanel();
    }
};

/*
|--------------------------------------------------------------------------
| CICLO DE VIDA
|--------------------------------------------------------------------------
*/

onMounted(() => {
    loadUniversities();

    loadEditais();

    document.addEventListener(
        "keydown",
        handleEscape
    );
});
</script>

<template>
    <div class="universities-page">

        <!-- =========================================================
             HERO
        ========================================================== -->

        <section class="universities-hero">

            <div class="hero-decoration hero-decoration-one"></div>
            <div class="hero-decoration hero-decoration-two"></div>

            <div class="container position-relative">

                <div class="row justify-content-center text-center">

                    <div class="col-lg-9">

                        <div class="hero-icon">
                            <i class="bi bi-mortarboard-fill"></i>
                        </div>

                        <span class="hero-badge">
                            <i class="bi bi-buildings me-2"></i>
                            UNIVERSIDADES
                        </span>

                        <h1 class="hero-title">
                            Encontre a universidade
                            <span>certa para si</span>
                        </h1>

                        <p class="hero-description">
                            Explore universidades, cursos e disciplinas
                            disponíveis na plataforma ADMISSÃO MZ.
                        </p>

                    </div>

                </div>

                <!-- PESQUISA -->

                <div class="row justify-content-center mt-4">

                    <div class="col-lg-7 col-md-9">

                        <div class="hero-search">

                            <i class="bi bi-search"></i>

                            <input
                                v-model="search"
                                type="text"
                                placeholder="Pesquisar universidade, sigla ou nome..."
                            />

                            <button
                                v-if="search"
                                type="button"
                                @click="search = ''"
                                title="Limpar pesquisa"
                            >
                                <i class="bi bi-x-lg"></i>
                            </button>

                        </div>

                    </div>

                </div>

            </div>
        </section>


        <!-- =========================================================
             CONTEÚDO
        ========================================================== -->

        <section class="universities-content">

            <div class="container">

                <!-- CABEÇALHO -->

                <div
                    class="section-heading d-flex flex-wrap justify-content-between align-items-end gap-3"
                >

                    <div>

                        <span class="section-label">
                            <i class="bi bi-buildings me-2"></i>
                            INSTITUIÇÕES
                        </span>

                        <h2>
                            Universidades disponíveis
                        </h2>

                        <p>
                            Selecione uma universidade para
                            conhecer os seus cursos e disciplinas.
                        </p>

                    </div>

                    <div class="university-counter">

                        <strong>
                            {{ filteredUniversities.length }}
                        </strong>

                        <span>
                            universidade{{
                                filteredUniversities.length === 1
                                    ? ""
                                    : "s"
                            }}
                        </span>

                    </div>

                </div>


                <!-- =================================================
                     LOADING
                ================================================== -->

                <div
                    v-if="loading"
                    class="loading-state"
                >

                    <div class="loading-animation">

                        <div class="spinner-border text-primary"></div>

                    </div>

                    <h5>
                        A carregar universidades...
                    </h5>

                    <p>
                        Estamos a preparar as instituições
                        disponíveis na plataforma.
                    </p>

                </div>


                <!-- =================================================
                     ERRO
                ================================================== -->

                <div
                    v-else-if="error"
                    class="error-state"
                >

                    <div class="error-icon">
                        <i class="bi bi-exclamation-triangle"></i>
                    </div>

                    <h4>
                        Não foi possível carregar
                    </h4>

                    <p>
                        {{ error }}
                    </p>

                    <button
                        type="button"
                        class="btn btn-primary"
                        @click="loadUniversities"
                    >
                        <i class="bi bi-arrow-clockwise me-2"></i>
                        Tentar novamente
                    </button>

                </div>


                <!-- =================================================
                     NENHUMA UNIVERSIDADE
                ================================================== -->

                <div
                    v-else-if="filteredUniversities.length === 0"
                    class="empty-state"
                >

                    <div class="empty-icon">
                        <i class="bi bi-search"></i>
                    </div>

                    <h4>
                        Nenhuma universidade encontrada
                    </h4>

                    <p>
                        Não encontramos nenhuma universidade
                        correspondente à sua pesquisa.
                    </p>

                    <button
                        v-if="search"
                        type="button"
                        class="btn btn-outline-primary"
                        @click="search = ''"
                    >
                        Limpar pesquisa
                    </button>

                </div>


                <!-- =================================================
                     GRID DE UNIVERSIDADES
                ================================================== -->

                <div
                    v-else
                    class="row g-4"
                >

                    <div
                        v-for="university in filteredUniversities"
                        :key="university.id"
                        class="col-xl-4 col-lg-4 col-md-6"
                    >

                        <article
                            class="university-card"
                            @click="openUniversity(university)"
                        >

                            <!-- TOPO DO CARD -->

                            <div class="university-card-top">

                                <div class="university-logo-wrapper">

                                    <img
                                        v-if="getUniversityLogo(university)"
                                        :src="
                                            getUniversityLogo(
                                                university
                                            )
                                        "
                                        :alt="university.name"
                                        class="university-logo"
                                    />

                                    <div
                                        v-else
                                        class="university-logo-placeholder"
                                    >
                                        <i class="bi bi-building"></i>
                                    </div>

                                </div>

                                <div class="university-status">
                                    <span>
                                        <i
                                            class="bi bi-patch-check-fill me-1"
                                        ></i>
                                        Disponível
                                    </span>
                                </div>

                            </div>


                            <!-- INFORMAÇÕES -->

                            <div class="university-card-body">

                                <div
                                    v-if="university.short_name"
                                    class="university-short-name"
                                >
                                    {{ university.short_name }}
                                </div>

                                <h3>
                                    {{ university.name }}
                                </h3>

                                <p
                                    v-if="university.description"
                                    class="university-description"
                                >
                                    {{ university.description }}
                                </p>

                                <p
                                    v-else
                                    class="university-description"
                                >
                                    Explore os cursos,
                                    disciplinas e oportunidades
                                    desta universidade.
                                </p>


                                <!-- INFORMAÇÕES RÁPIDAS -->

                                <div class="quick-info">

                                    <div>
                                        <i class="bi bi-mortarboard"></i>
                                        <span>Cursos</span>
                                    </div>

                                    <div>
                                        <i class="bi bi-book"></i>
                                        <span>Disciplinas</span>
                                    </div>

                                    <div>
                                        <i class="bi bi-file-earmark-text"></i>
                                        <span>Exames</span>
                                    </div>

                                    <!-- EDITAIS -->

                                    <a
                                        v-if="editaisOf(university.id).length"
                                        :href="editalUrl(editaisOf(university.id)[0])"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        class="quick-info-item quick-info-edital"
                                        :title="editaisOf(university.id)[0].title"
                                        @click.stop
                                    >
                                        <i class="bi bi-file-earmark-pdf"></i>

                                        <span>
                                            Editais

                                            <span
                                                v-if="editaisOf(university.id).length > 1"
                                                class="edital-count"
                                            >
                                                {{ editaisOf(university.id).length }}
                                            </span>
                                        </span>
                                    </a>

                                    <div
                                        v-else
                                        class="quick-info-item quick-info-edital disabled"
                                    >
                                        <i class="bi bi-file-earmark-pdf"></i>
                                        <span>Editais</span>
                                    </div>

                                </div>

                            </div>


                            <!-- FOOTER -->

                            <div class="university-card-footer">

                                <span>
                                    Explorar universidade
                                </span>

                                <span class="explore-icon">
                                    <i class="bi bi-arrow-right"></i>
                                </span>

                            </div>

                        </article>

                    </div>

                </div>

            </div>

        </section>


        <!-- =========================================================
             PAINEL DA UNIVERSIDADE
        ========================================================== -->

        <Transition name="panel">

            <div
                v-if="showUniversityPanel"
                class="university-overlay"
                @click.self="closeUniversityPanel"
            >

                <div class="university-panel">

                    <!-- =================================================
                         HEADER DO PAINEL
                    ================================================== -->

                    <div class="university-panel-header">

                        <div class="container-fluid">

                            <div
                                class="d-flex align-items-center justify-content-between gap-3"
                            >

                                <div
                                    class="d-flex align-items-center gap-3"
                                >

                                    <div class="panel-logo">

                                        <img
                                            v-if="
                                                selectedUniversity?.logo
                                            "
                                            :src="
                                                selectedUniversity.logo
                                            "
                                            :alt="
                                                selectedUniversity.name
                                            "
                                        />

                                        <i
                                            v-else
                                            class="bi bi-building"
                                        ></i>

                                    </div>

                                    <div>

                                        <div
                                            v-if="
                                                selectedUniversity?.short_name
                                            "
                                            class="panel-short-name"
                                        >
                                            {{
                                                selectedUniversity.short_name
                                            }}
                                        </div>

                                        <h2>
                                            {{
                                                selectedUniversity?.name
                                            }}
                                        </h2>

                                    </div>

                                </div>

                                <button
                                    type="button"
                                    class="panel-close"
                                    @click="closeUniversityPanel"
                                >
                                    <i class="bi bi-x-lg"></i>
                                </button>

                            </div>

                        </div>

                    </div>


                    <!-- =================================================
                         CONTEÚDO
                    ================================================== -->

                    <div
                        class="university-panel-content"
                    >

                        <div class="container py-4">

                            <!-- DESCRIÇÃO -->

                            <div
                                v-if="
                                    selectedUniversity?.description
                                "
                                class="university-intro"
                            >

                                <div class="intro-icon">
                                    <i class="bi bi-info-circle"></i>
                                </div>

                                <div>
                                    <h5>
                                        Sobre a universidade
                                    </h5>

                                    <p>
                                        {{
                                            selectedUniversity.description
                                        }}
                                    </p>
                                </div>

                            </div>


                            <!-- WEBSITE -->

                            <div
                                v-if="
                                    selectedUniversity?.website
                                "
                                class="mb-4"
                            >

                                <a
                                    :href="
                                        getWebsite(
                                            selectedUniversity.website
                                        )
                                    "
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    class="website-button"
                                >
                                    <i
                                        class="bi bi-globe2"
                                    ></i>

                                    Visitar website da universidade

                                    <i
                                        class="bi bi-arrow-up-right ms-auto"
                                    ></i>
                                </a>

                            </div>


                            <!-- TÍTULO -->

                            <div class="panel-section-heading">

                                <div>

                                    <span>
                                        <i
                                            class="bi bi-mortarboard-fill me-2"
                                        ></i>
                                        FORMAÇÃO
                                    </span>

                                    <h3>
                                        Cursos disponíveis
                                    </h3>

                                    <p>
                                        Explore os cursos e veja
                                        as disciplinas de cada formação.
                                    </p>

                                </div>

                            </div>


                            <!-- LOADING CURSOS -->

                            <div
                                v-if="loadingCourses"
                                class="panel-loading"
                            >

                                <div
                                    class="spinner-border text-primary"
                                ></div>

                                <span>
                                    A carregar cursos...
                                </span>

                            </div>


                            <!-- SEM CURSOS -->

                            <div
                                v-else-if="courses.length === 0"
                                class="panel-empty"
                            >

                                <i class="bi bi-mortarboard"></i>

                                <h5>
                                    Nenhum curso disponível
                                </h5>

                                <p>
                                    Ainda não existem cursos
                                    associados a esta universidade.
                                </p>

                            </div>


                            <!-- CURSOS -->

                            <div
                                v-else
                                class="courses-list"
                            >

                                <div
                                    v-for="course in courses"
                                    :key="course.id"
                                    class="course-item"
                                    :class="{
                                        'course-active':
                                            selectedCourse ===
                                            course.id
                                    }"
                                >

                                    <!-- CURSO HEADER -->

                                    <button
                                        type="button"
                                        class="course-header"
                                        @click="
                                            loadSubjects(course)
                                        "
                                    >

                                        <div
                                            class="course-icon"
                                        >
                                            <i
                                                class="bi bi-mortarboard"
                                            ></i>
                                        </div>

                                        <div
                                            class="course-info"
                                        >

                                            <span
                                                v-if="
                                                    course.short_name
                                                "
                                                class="course-code"
                                            >
                                                {{
                                                    course.short_name
                                                }}
                                            </span>

                                            <h4>
                                                {{
                                                    course.name
                                                }}
                                            </h4>

                                            <span
                                                v-if="
                                                    getSubjectCount(
                                                        course.id
                                                    ) !== null
                                                "
                                                class="subject-count"
                                            >
                                                <i
                                                    class="bi bi-book me-1"
                                                ></i>

                                                {{
                                                    getSubjectCount(
                                                        course.id
                                                    )
                                                }}

                                                disciplina{{
                                                    getSubjectCount(
                                                        course.id
                                                    ) === 1
                                                        ? ""
                                                        : "s"
                                                }}
                                            </span>

                                            <span
                                                v-else
                                                class="subject-count"
                                            >
                                                Ver disciplinas
                                            </span>

                                        </div>

                                        <div
                                            class="course-arrow"
                                        >

                                            <i
                                                class="bi"
                                                :class="
                                                    selectedCourse ===
                                                    course.id
                                                        ? 'bi-chevron-up'
                                                        : 'bi-chevron-down'
                                                "
                                            ></i>

                                        </div>

                                    </button>


                                    <!-- DISCIPLINAS -->

                                    <Transition name="subjects">

                                        <div
                                            v-if="
                                                selectedCourse ===
                                                course.id
                                            "
                                            class="course-subjects"
                                        >

                                            <div
                                                v-if="
                                                    loadingSubjects[
                                                        course.id
                                                    ]
                                                "
                                                class="subjects-loading"
                                            >

                                                <div
                                                    class="spinner-border spinner-border-sm text-primary"
                                                ></div>

                                                <span>
                                                    A carregar
                                                    disciplinas...
                                                </span>

                                            </div>


                                            <div
                                                v-else-if="
                                                    courseSubjects[
                                                        course.id
                                                    ]?.length ===
                                                        0
                                                "
                                                class="subjects-empty"
                                            >

                                                <i
                                                    class="bi bi-book"
                                                ></i>

                                                <span>
                                                    Nenhuma disciplina
                                                    encontrada.
                                                </span>

                                            </div>


                                            <div
                                                v-else
                                                class="subjects-grid"
                                            >

                                                <div
                                                    v-for="(
                                                        subject,
                                                        index
                                                    ) in courseSubjects[
                                                        course.id
                                                    ]"
                                                    :key="
                                                        subject.id
                                                    "
                                                    class="subject-card"
                                                >

                                                    <div
                                                        class="subject-number"
                                                    >
                                                        {{
                                                            String(
                                                                index +
                                                                    1
                                                            ).padStart(
                                                                2,
                                                                "0"
                                                            )
                                                        }}
                                                    </div>

                                                    <div>

                                                        <h5>
                                                            {{
                                                                subject.name
                                                            }}
                                                        </h5>

                                                        <span
                                                            v-if="
                                                                subject.slug
                                                            "
                                                        >
                                                            {{
                                                                subject.slug
                                                            }}
                                                        </span>

                                                    </div>

                                                </div>

                                            </div>

                                        </div>

                                    </Transition>

                                </div>

                            </div>


                            <!-- =================================================
                                 EXAMES
                            ================================================== -->

                            <div class="exam-information">

                                <div class="exam-information-icon">
                                    <i
                                        class="bi bi-file-earmark-text"
                                    ></i>
                                </div>

                                <div>

                                    <span>
                                        EXAMES DE ADMISSÃO
                                    </span>

                                    <h4>
                                        Prepare-se para os seus exames
                                    </h4>

                                    <p>
                                        Depois de criar a sua conta,
                                        poderá aceder aos exames
                                        disponíveis e realizar
                                        as avaliações na sua área
                                        de estudante.
                                    </p>

                                </div>

                                <router-link
                                    :to="{
                                        name: 'ClientRegister'
                                    }"
                                    class="btn btn-primary exam-button"
                                    @click="
                                        closeUniversityPanel
                                    "
                                >
                                    Criar conta
                                    <i
                                        class="bi bi-arrow-right ms-2"
                                    ></i>
                                </router-link>

                            </div>

                        </div>

                    </div>


                    <!-- =================================================
                         FOOTER DO PAINEL
                    ================================================== -->

                    <div class="university-panel-footer">

                        <div
                            class="container-fluid d-flex justify-content-between align-items-center gap-3"
                        >

                            <span>
                                <i
                                    class="bi bi-info-circle me-2"
                                ></i>

                                Explore os cursos e disciplinas
                                disponíveis.
                            </span>

                            <button
                                type="button"
                                class="btn btn-light"
                                @click="
                                    scrollPanelTop()
                                "
                            >
                                <i
                                    class="bi bi-arrow-up me-2"
                                ></i>
                                Voltar ao topo
                            </button>

                        </div>

                    </div>

                </div>

            </div>

        </Transition>

    </div>
</template>

<style scoped>
/*
|--------------------------------------------------------------------------
| PÁGINA
|--------------------------------------------------------------------------
*/

.universities-page {
    min-height: 100vh;
    background: #f8fafc;
}

/*
|--------------------------------------------------------------------------
| HERO
|--------------------------------------------------------------------------
*/

.universities-hero {
    position: relative;
    overflow: hidden;
    padding: 100px 0 80px;
    background:
        radial-gradient(
            circle at 10% 20%,
            rgba(13, 110, 253, 0.18),
            transparent 35%
        ),
        radial-gradient(
            circle at 90% 80%,
            rgba(111, 66, 193, 0.16),
            transparent 35%
        ),
        linear-gradient(
            135deg,
            #071a35 0%,
            #0b2d59 50%,
            #102f5d 100%
        );
    color: #ffffff;
}

.hero-decoration {
    position: absolute;
    border-radius: 50%;
    border: 1px solid rgba(255, 255, 255, 0.08);
    pointer-events: none;
}

.hero-decoration-one {
    width: 420px;
    height: 420px;
    top: -220px;
    left: -160px;
}

.hero-decoration-two {
    width: 500px;
    height: 500px;
    right: -230px;
    bottom: -280px;
}

.hero-icon {
    width: 72px;
    height: 72px;
    margin: 0 auto 20px;
    border-radius: 22px;
    background: rgba(255, 255, 255, 0.1);
    border: 1px solid rgba(255, 255, 255, 0.15);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 2rem;
    backdrop-filter: blur(10px);
}

.hero-badge {
    display: inline-flex;
    align-items: center;
    padding: 8px 16px;
    border-radius: 50px;
    background: rgba(255, 255, 255, 0.1);
    border: 1px solid rgba(255, 255, 255, 0.15);
    font-size: 0.78rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    margin-bottom: 18px;
}

.hero-title {
    font-size: clamp(2.2rem, 5vw, 4rem);
    line-height: 1.1;
    font-weight: 800;
    letter-spacing: -0.04em;
    margin-bottom: 20px;
}

.hero-title span {
    display: block;
    background: linear-gradient(
        90deg,
        #ffffff,
        #9ec5fe
    );
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
}

.hero-description {
    max-width: 680px;
    margin: 0 auto;
    color: rgba(255, 255, 255, 0.75);
    font-size: 1.08rem;
    line-height: 1.8;
}

.hero-search {
    height: 62px;
    display: flex;
    align-items: center;
    position: relative;
    background: #ffffff;
    border-radius: 16px;
    padding: 0 18px;
    box-shadow: 0 20px 50px rgba(0, 0, 0, 0.22);
}

.hero-search > i {
    color: #6c757d;
    font-size: 1.2rem;
    margin-right: 13px;
}

.hero-search input {
    flex: 1;
    height: 100%;
    border: 0;
    outline: 0;
    color: #212529;
    font-size: 0.98rem;
    background: transparent;
}

.hero-search input::placeholder {
    color: #9aa1aa;
}

.hero-search button {
    width: 34px;
    height: 34px;
    border: 0;
    border-radius: 50%;
    background: #f1f3f5;
    color: #6c757d;
}

/*
|--------------------------------------------------------------------------
| CONTEÚDO
|--------------------------------------------------------------------------
*/

.universities-content {
    padding: 75px 0 100px;
}

.section-heading {
    margin-bottom: 35px;
}

.section-label {
    display: inline-flex;
    align-items: center;
    color: #0d6efd;
    font-size: 0.76rem;
    font-weight: 800;
    letter-spacing: 0.1em;
    margin-bottom: 10px;
}

.section-heading h2 {
    font-size: clamp(1.8rem, 3vw, 2.5rem);
    font-weight: 800;
    color: #172033;
    margin-bottom: 8px;
}

.section-heading p {
    color: #6c757d;
    margin-bottom: 0;
}

.university-counter {
    display: flex;
    align-items: baseline;
    gap: 7px;
    padding: 11px 17px;
    border-radius: 12px;
    background: #ffffff;
    border: 1px solid #e9edf3;
    box-shadow: 0 5px 20px rgba(0, 0, 0, 0.04);
}

.university-counter strong {
    color: #0d6efd;
    font-size: 1.4rem;
}

.university-counter span {
    color: #6c757d;
    font-size: 0.85rem;
}

/*
|--------------------------------------------------------------------------
| CARD UNIVERSIDADE
|--------------------------------------------------------------------------
*/

.university-card {
    height: 100%;
    background: #ffffff;
    border: 1px solid #e9edf3;
    border-radius: 22px;
    overflow: hidden;
    cursor: pointer;
    box-shadow: 0 7px 25px rgba(20, 36, 60, 0.05);
    transition:
        transform 0.25s ease,
        box-shadow 0.25s ease,
        border-color 0.25s ease;
}

.university-card:hover {
    transform: translateY(-7px);
    border-color: rgba(13, 110, 253, 0.25);
    box-shadow: 0 18px 45px rgba(20, 36, 60, 0.11);
}

.university-card-top {
    min-height: 150px;
    padding: 25px;
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    background:
        linear-gradient(
            135deg,
            #f7faff,
            #eef5ff
        );
}

.university-logo-wrapper {
    width: 82px;
    height: 82px;
    border-radius: 20px;
    background: #ffffff;
    border: 1px solid #e4eaf2;
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
    box-shadow: 0 8px 20px rgba(20, 50, 90, 0.08);
}

.university-logo {
    width: 100%;
    height: 100%;
    object-fit: contain;
    padding: 8px;
}

.university-logo-placeholder {
    color: #0d6efd;
    font-size: 2rem;
}

.university-status {
    padding: 6px 10px;
    border-radius: 50px;
    background: #ffffff;
    color: #198754;
    font-size: 0.7rem;
    font-weight: 700;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05);
}

.university-card-body {
    padding: 25px;
}

.university-short-name {
    color: #0d6efd;
    font-size: 0.72rem;
    font-weight: 800;
    letter-spacing: 0.08em;
    margin-bottom: 7px;
}

.university-card-body h3 {
    color: #172033;
    font-size: 1.3rem;
    font-weight: 750;
    line-height: 1.35;
    margin-bottom: 10px;
}

.university-description {
    color: #6c757d;
    font-size: 0.88rem;
    line-height: 1.65;
    display: -webkit-box;
    -webkit-line-clamp: 3;
    -webkit-box-orient: vertical;
    overflow: hidden;
    min-height: 4.3em;
}

.quick-info {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 7px;
    margin-top: 20px;
}

.quick-info div,
.quick-info a {
    padding: 9px 5px;
    border-radius: 10px;
    background: #f7f9fc;
    text-align: center;
}

.quick-info a {
    display: block;
    text-decoration: none;
    cursor: pointer;
    transition: 0.2s ease;
}

.quick-info a:hover {
    background: #eef4ff;
}

.quick-info .disabled {
    opacity: 0.45;
}

.quick-info-edital i {
    color: #dc3545;
}

.quick-info a.quick-info-edital:hover i {
    color: #dc3545;
}

.edital-count {
    display: inline-block;
    min-width: 17px;
    padding: 1px 5px;
    margin-left: 4px;
    border-radius: 20px;
    background: #dc3545;
    color: #fff;
    font-size: 0.6rem;
    font-weight: 700;
}

.quick-info i {
    display: block;
    color: #0d6efd;
    margin-bottom: 3px;
}

.quick-info span {
    color: #6c757d;
    font-size: 0.68rem;
    font-weight: 600;
}

.university-card-footer {
    padding: 17px 25px;
    border-top: 1px solid #edf0f4;
    display: flex;
    align-items: center;
    justify-content: space-between;
    color: #0d6efd;
    font-size: 0.86rem;
    font-weight: 700;
}

.explore-icon {
    width: 35px;
    height: 35px;
    border-radius: 50%;
    background: #eef5ff;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: 0.2s ease;
}

.university-card:hover .explore-icon {
    background: #0d6efd;
    color: #ffffff;
}

/*
|--------------------------------------------------------------------------
| ESTADOS
|--------------------------------------------------------------------------
*/

.loading-state,
.error-state,
.empty-state {
    min-height: 350px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
}

.loading-animation {
    margin-bottom: 20px;
}

.loading-state h5,
.error-state h4,
.empty-state h4 {
    color: #172033;
    font-weight: 700;
}

.loading-state p,
.error-state p,
.empty-state p {
    color: #6c757d;
    max-width: 500px;
}

.error-icon,
.empty-icon {
    width: 72px;
    height: 72px;
    border-radius: 22px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 1.8rem;
    margin-bottom: 15px;
}

.error-icon {
    background: #fff1f2;
    color: #dc3545;
}

.empty-icon {
    background: #eef5ff;
    color: #0d6efd;
}

/*
|--------------------------------------------------------------------------
| OVERLAY / PAINEL
|--------------------------------------------------------------------------
*/

.university-overlay {
    position: fixed;
    inset: 0;
    z-index: 2000;
    background: rgba(4, 13, 28, 0.72);
    backdrop-filter: blur(7px);
    display: flex;
    justify-content: flex-end;
}

.university-panel {
    width: min(920px, 100%);
    height: 100%;
    background: #f8fafc;
    display: flex;
    flex-direction: column;
    box-shadow: -15px 0 50px rgba(0, 0, 0, 0.2);
}

.university-panel-header {
    flex-shrink: 0;
    padding: 20px 25px;
    background:
        linear-gradient(
            135deg,
            #071a35,
            #0d6efd
        );
    color: #ffffff;
}

.panel-logo {
    width: 62px;
    height: 62px;
    border-radius: 17px;
    background: #ffffff;
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
    color: #0d6efd;
    font-size: 1.6rem;
}

.panel-logo img {
    width: 100%;
    height: 100%;
    object-fit: contain;
    padding: 6px;
}

.panel-short-name {
    color: rgba(255, 255, 255, 0.65);
    font-size: 0.72rem;
    font-weight: 800;
    letter-spacing: 0.08em;
}

.university-panel-header h2 {
    font-size: 1.35rem;
    font-weight: 750;
    margin: 2px 0 0;
}

.panel-close {
    width: 42px;
    height: 42px;
    border: 1px solid rgba(255, 255, 255, 0.2);
    border-radius: 12px;
    background: rgba(255, 255, 255, 0.1);
    color: #ffffff;
    display: flex;
    align-items: center;
    justify-content: center;
}

.panel-close:hover {
    background: rgba(255, 255, 255, 0.2);
}

.university-panel-content {
    flex: 1;
    overflow-y: auto;
}

.university-panel-footer {
    flex-shrink: 0;
    padding: 12px 20px;
    background: #ffffff;
    border-top: 1px solid #e8ecf2;
    color: #6c757d;
    font-size: 0.78rem;
}

.university-panel-footer .btn {
    font-size: 0.78rem;
}

/*
|--------------------------------------------------------------------------
| INTRO
|--------------------------------------------------------------------------
*/

.university-intro {
    display: flex;
    gap: 15px;
    padding: 20px;
    background: #ffffff;
    border: 1px solid #e9edf3;
    border-radius: 16px;
    margin-bottom: 18px;
}

.intro-icon {
    width: 42px;
    height: 42px;
    flex-shrink: 0;
    border-radius: 12px;
    background: #eef5ff;
    color: #0d6efd;
    display: flex;
    align-items: center;
    justify-content: center;
}

.university-intro h5 {
    color: #172033;
    font-weight: 700;
    font-size: 0.95rem;
    margin-bottom: 5px;
}

.university-intro p {
    color: #6c757d;
    font-size: 0.86rem;
    line-height: 1.65;
    margin: 0;
}

.website-button {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 13px 16px;
    border-radius: 13px;
    background: #ffffff;
    border: 1px solid #e9edf3;
    color: #0d6efd;
    text-decoration: none;
    font-size: 0.85rem;
    font-weight: 650;
    transition: 0.2s ease;
}

.website-button:hover {
    background: #eef5ff;
}

/*
|--------------------------------------------------------------------------
| TÍTULO DO PAINEL
|--------------------------------------------------------------------------
*/

.panel-section-heading {
    margin: 30px 0 17px;
}

.panel-section-heading span {
    color: #0d6efd;
    font-size: 0.7rem;
    font-weight: 800;
    letter-spacing: 0.1em;
}

.panel-section-heading h3 {
    color: #172033;
    font-size: 1.55rem;
    font-weight: 800;
    margin: 6px 0;
}

.panel-section-heading p {
    color: #6c757d;
    font-size: 0.84rem;
    margin: 0;
}

/*
|--------------------------------------------------------------------------
| CURSOS
|--------------------------------------------------------------------------
*/

.panel-loading,
.panel-empty {
    min-height: 180px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    color: #6c757d;
    text-align: center;
}

.panel-empty i {
    font-size: 2rem;
    color: #adb5bd;
    margin-bottom: 10px;
}

.panel-empty h5 {
    color: #495057;
}

.panel-empty p {
    font-size: 0.83rem;
}

.course-item {
    background: #ffffff;
    border: 1px solid #e7ebf1;
    border-radius: 16px;
    margin-bottom: 11px;
    overflow: hidden;
    transition: 0.2s ease;
}

.course-item:hover {
    border-color: #cfe0fb;
}

.course-active {
    border-color: rgba(13, 110, 253, 0.35);
    box-shadow: 0 7px 20px rgba(13, 110, 253, 0.07);
}

.course-header {
    width: 100%;
    border: 0;
    background: transparent;
    display: flex;
    align-items: center;
    text-align: left;
    padding: 16px;
    gap: 14px;
    cursor: pointer;
}

.course-icon {
    width: 47px;
    height: 47px;
    flex-shrink: 0;
    border-radius: 13px;
    background: #eef5ff;
    color: #0d6efd;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 1.2rem;
}

.course-info {
    flex: 1;
}

.course-code {
    color: #0d6efd;
    font-size: 0.67rem;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.07em;
}

.course-info h4 {
    color: #202938;
    font-size: 0.96rem;
    font-weight: 700;
    margin: 2px 0 3px;
}

.subject-count {
    color: #8a94a3;
    font-size: 0.72rem;
}

.course-arrow {
    color: #8a94a3;
    font-size: 0.85rem;
}

.course-subjects {
    padding: 0 16px 16px 77px;
    border-top: 1px solid #edf0f4;
    background: #fbfcfe;
}

.subjects-loading {
    display: flex;
    align-items: center;
    gap: 10px;
    color: #6c757d;
    padding: 20px 0 5px;
    font-size: 0.78rem;
}

.subjects-empty {
    display: flex;
    align-items: center;
    gap: 8px;
    color: #8a94a3;
    padding: 20px 0 5px;
    font-size: 0.78rem;
}

.subjects-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 9px;
    padding-top: 13px;
}

.subject-card {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 11px;
    background: #ffffff;
    border: 1px solid #e9edf3;
    border-radius: 11px;
}

.subject-number {
    width: 32px;
    height: 32px;
    flex-shrink: 0;
    border-radius: 9px;
    background: #eef5ff;
    color: #0d6efd;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 0.65rem;
    font-weight: 800;
}

.subject-card h5 {
    color: #394354;
    font-size: 0.76rem;
    font-weight: 650;
    margin: 0;
}

.subject-card span {
    display: block;
    color: #a0a7b1;
    font-size: 0.62rem;
    margin-top: 2px;
}

/*
|--------------------------------------------------------------------------
| EXAMES
|--------------------------------------------------------------------------
*/

.exam-information {
    display: flex;
    align-items: center;
    gap: 16px;
    margin-top: 30px;
    padding: 20px;
    border-radius: 18px;
    background:
        linear-gradient(
            135deg,
            #071a35,
            #0d6efd
        );
    color: #ffffff;
}

.exam-information-icon {
    width: 50px;
    height: 50px;
    flex-shrink: 0;
    border-radius: 14px;
    background: rgba(255, 255, 255, 0.12);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 1.3rem;
}

.exam-information span {
    font-size: 0.66rem;
    font-weight: 800;
    letter-spacing: 0.08em;
    color: rgba(255, 255, 255, 0.65);
}

.exam-information h4 {
    font-size: 1rem;
    font-weight: 700;
    margin: 3px 0 5px;
}

.exam-information p {
    color: rgba(255, 255, 255, 0.7);
    font-size: 0.75rem;
    line-height: 1.55;
    margin: 0;
}

.exam-button {
    flex-shrink: 0;
    margin-left: auto;
}

/*
|--------------------------------------------------------------------------
| TRANSITIONS
|--------------------------------------------------------------------------
*/

.panel-enter-active,
.panel-leave-active {
    transition: opacity 0.25s ease;
}

.panel-enter-active .university-panel,
.panel-leave-active .university-panel {
    transition: transform 0.3s ease;
}

.panel-enter-from,
.panel-leave-to {
    opacity: 0;
}

.panel-enter-from .university-panel,
.panel-leave-to .university-panel {
    transform: translateX(100%);
}

.subjects-enter-active,
.subjects-leave-active {
    transition:
        opacity 0.2s ease,
        max-height 0.25s ease;
    overflow: hidden;
}

.subjects-enter-from,
.subjects-leave-to {
    opacity: 0;
    max-height: 0;
}

.subjects-enter-to,
.subjects-leave-from {
    opacity: 1;
    max-height: 1000px;
}

/*
|--------------------------------------------------------------------------
| RESPONSIVO
|--------------------------------------------------------------------------
*/

@media (max-width: 768px) {

    .universities-hero {
        padding: 70px 0 55px;
    }

    .hero-title {
        font-size: 2.2rem;
    }

    .universities-content {
        padding: 50px 0 70px;
    }

    .university-card-top {
        min-height: 135px;
    }

    .university-panel-header {
        padding: 15px;
    }

    .university-panel-header h2 {
        font-size: 1rem;
    }

    .panel-logo {
        width: 50px;
        height: 50px;
    }

    .subjects-grid {
        grid-template-columns: 1fr;
    }

    .course-subjects {
        padding-left: 16px;
    }

    .exam-information {
        flex-wrap: wrap;
    }

    .exam-button {
        width: 100%;
        margin-left: 0;
    }

    .university-panel-footer span {
        display: none;
    }
}

@media (max-width: 480px) {

    .hero-search {
        height: 56px;
    }

    .university-card-body {
        padding: 20px;
    }

    .university-card-footer {
        padding: 15px 20px;
    }

    .quick-info span {
        font-size: 0.61rem;
    }
}
</style>


