<script setup>
import { ref, computed, onMounted } from "vue";
import { useRoute, useRouter } from "vue-router";
import api from "../../services/api.js";
import { resolveUploadUrl } from "../../services/media.js";
import PublicAuthModal from "../../components/public/PublicAuthModal.vue";

const route = useRoute();
const router = useRouter();
const authOpen = ref(false);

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
const selectedFilter = ref("all");
const moreFiltersOpen = ref(false);

const selectedUniversity = ref(null);
const selectedCourse = ref(null);

const courses = ref([]);
const courseSubjects = ref({});

const loadingCourses = ref(false);
const loadingSubjects = ref({});

const showUniversityPanel = ref(false);

const openAuth = () => { authOpen.value = true; };
const goAfterAuth = () => { authOpen.value = false; router.push({ name: "ClientDashboard" }); };

/*
|--------------------------------------------------------------------------
| UNIVERSIDADES FILTRADAS
|--------------------------------------------------------------------------
*/

/*
|--------------------------------------------------------------------------
| ORDEM E LOGOTIPOS OFICIAIS
|--------------------------------------------------------------------------
| A listagem segue a ordem pedida pela equipa: UEM, UP, Unilicungo,
| Unilúrio, Unipúnguè, Unizambeze, Unirovuma, UJC, ISCAM, ISCISA,
| ACIPOL, Academia Militar e Escola Náutica. Os ficheiros vivem em
| public/logos-universidades.
*/

const UNIVERSITY_ORDER = [
    { pattern: /\buem\b|eduardo\s*m?ondlane/i, logo: "/logos-universidades/uem.png" },
    { pattern: /\bup\b|pedag[oó]gica/i, logo: "/logos-universidades/up.png" },
    { pattern: /unilicungo|licungo/i, logo: "/logos-universidades/unilicungo.png" },
    { pattern: /unil[uú]rio|l[uú]rio/i, logo: "/logos-universidades/unilurio.jpg" },
    { pattern: /unip[uú]ngu[eè]|p[uú]ngu[eè]/i, logo: "/logos-universidades/unipungue.jpg" },
    { pattern: /unizambeze|zambeze/i, logo: "/logos-universidades/unizambeze.jpg" },
    { pattern: /unirovuma|rovuma/i, logo: "/logos-universidades/unirovuma.png" },
    { pattern: /\bujc\b|joaquim\s*chissano/i, logo: "/logos-universidades/ujc.png" },
    { pattern: /\biscam\b/i, logo: "/logos-universidades/iscam.jpg" },
    { pattern: /\biscisa\b|ci[eê]ncias\s+de\s+sa[uú]de/i, logo: "/logos-universidades/iscisa.jpg" },
    { pattern: /\bacipol\b/i, logo: "/logos-universidades/acipol.jpg" },
    { pattern: /academia\s*militar/i, logo: "/logos-universidades/academia-militar.jpg" },
    { pattern: /n[aá]utica/i, logo: "/logos-universidades/escola-nautica.png" },
    { pattern: /\bcfjj\b|jur[ií]dica/i, logo: "/logos-universidades/cfjj.png" }
];

const universityEntry = (university) =>
    UNIVERSITY_ORDER.find((entry) =>
        entry.pattern.test(
            `${university?.short_name || ""} ${university?.name || ""} ${university?.slug || ""}`
        )
    ) || null;

const universityOrder = (university) => {
    const index = UNIVERSITY_ORDER.indexOf(universityEntry(university));

    return index === -1 ? UNIVERSITY_ORDER.length : index;
};

const filteredUniversities = computed(() => {
    const term = search.value.trim().toLowerCase();
    return [...universities.value].filter((university) => {
        const matchesSearch = !term || (
            university.name?.toLowerCase().includes(term) ||
            university.short_name?.toLowerCase().includes(term) ||
            university.description?.toLowerCase().includes(term) ||
            university.website?.toLowerCase().includes(term)
        );

        const matchesFilter = selectedFilter.value === "all" ||
            (selectedFilter.value === "editais" && editaisOf(university.id).length > 0) ||
            (selectedFilter.value === "website" && Boolean(university.website));

        return matchesSearch && matchesFilter;
    }).sort((a, b) =>
        universityOrder(a) - universityOrder(b) ||
        String(a.name || "").localeCompare(String(b.name || ""), "pt")
    );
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
    const entry = universityEntry(university);

    // Logotipo oficial da pasta local; a base de dados serve de
    // alternativa para instituições fora da lista.
    return entry?.logo || resolveUploadUrl(university?.logo);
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

    if (String(route.query.auth || "") === "1") {
        authOpen.value = true;
    }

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
            <div class="hero-landmark" aria-hidden="true"><i class="bi bi-bank2"></i></div>

            <div class="container position-relative">

                <div class="row justify-content-center text-center">

                    <div class="col-lg-9">

                        <span class="hero-badge">
                            <i class="bi bi-bank me-2"></i>
                            UNIVERSIDADES
                        </span>

                        <h1 class="hero-title">
                            Encontre a universidade certa para si
                        </h1>

                        <p class="hero-description">
                            Explore universidades, cursos e disciplinas
                            disponíveis na plataforma ADMISSÃO MZ.
                        </p>

                    </div>

                </div>

                <!-- PESQUISA -->

                <div class="row justify-content-center mt-3">

                    <div class="col-lg-8 col-md-10">

                        <form class="hero-search" @submit.prevent>

                            <i class="bi bi-search"></i>

                            <input
                                v-model="search"
                                type="text"
                                placeholder="Pesquisar universidade, curso ou nome..."
                                aria-label="Pesquisar universidade, curso ou nome"
                            />

                            <button
                                type="submit"
                                class="search-submit"
                            >
                                Pesquisar
                            </button>

                            <button
                                v-if="search"
                                type="button"
                                class="search-clear"
                                @click="search = ''"
                                title="Limpar pesquisa"
                                aria-label="Limpar pesquisa"
                            >
                                <i class="bi bi-x-lg"></i>
                            </button>

                        </form>

                        <div class="university-filter-pills" aria-label="Filtros de universidades">
                            <button :class="{ active: selectedFilter === 'all' }" @click="selectedFilter = 'all'">
                                <i class="bi bi-collection"></i> Todas
                            </button>
                            <button :class="{ active: selectedFilter === 'editais' }" @click="selectedFilter = 'editais'">
                                <i class="bi bi-file-earmark-pdf"></i> Com editais
                            </button>
                            <button class="filter-toggle" :class="{ active: moreFiltersOpen }" @click="moreFiltersOpen = !moreFiltersOpen">
                                <i class="bi bi-sliders"></i> Mais filtros <i class="bi bi-chevron-down"></i>
                            </button>
                            <button v-if="moreFiltersOpen" :class="{ active: selectedFilter === 'website' }" @click="selectedFilter = 'website'">
                                <i class="bi bi-link-45deg"></i> Com site oficial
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
                    class="universities-grid"
                >

                    <div
                        v-for="university in filteredUniversities"
                        :key="university.id"
                        class="university-grid-item"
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

                                <div class="university-card-meta">
                                    <span>
                                        <i class="bi bi-geo-alt"></i>
                                        {{ university.province || university.city || "Moçambique" }}
                                    </span>
                                    <span>
                                        <i class="bi bi-file-earmark-pdf"></i>
                                        {{ editaisOf(university.id).length }} edital{{ editaisOf(university.id).length === 1 ? "" : "s" }}
                                    </span>
                                    <a
                                        v-if="university.website"
                                        :href="getWebsite(university.website)"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        @click.stop
                                    >
                                        <i class="bi bi-box-arrow-up-right"></i> Site oficial
                                    </a>
                                </div>

                            </div>


                            <!-- FOOTER -->

                            <div class="university-card-footer">
                                <button type="button" class="university-card-action" @click.stop="openUniversity(university)">
                                    Ver cursos
                                    <i class="bi bi-arrow-right"></i>
                                </button>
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
                                                getUniversityLogo(
                                                    selectedUniversity
                                                )
                                            "
                                            :src="
                                                getUniversityLogo(
                                                    selectedUniversity
                                                )
                                            "
                                            :alt="
                                                selectedUniversity?.name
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
                                                    class="subject-card subject-card-locked"
                                                    role="button"
                                                    tabindex="0"
                                                    title="Crie conta para acessar esta disciplina"
                                                    @click="openAuth"
                                                    @keydown.enter="openAuth"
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

        <PublicAuthModal
            :open="authOpen"
            title="Crie a sua conta para abrir a disciplina"
            message="Registe-se ou entre para ver as disciplinas, os materiais de apoio e praticar os exames desta universidade."
            @close="authOpen = false"
            @authenticated="goAfterAuth"
        />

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
    padding: 34px 0 28px;
    background:
        radial-gradient(ellipse at 82% 100%, rgba(75, 177, 180, .16), transparent 33%),
        linear-gradient(120deg, #edf7fc 0%, #dfeff8 58%, #e8f5fa 100%);
    color: #173653;
}

.hero-decoration {
    position: absolute;
    border-radius: 50%;
    border: 1px solid rgba(255, 255, 255, 0.5);
    pointer-events: none;
}

.hero-decoration-one {
    width: 420px;
    height: 420px;
    top: -260px;
    left: -210px;
    background: rgba(98, 180, 218, .08);
}

.hero-decoration-two {
    width: 500px;
    height: 500px;
    right: -250px;
    bottom: -330px;
    background: rgba(53, 176, 157, .08);
}

.hero-landmark {
    position: absolute;
    right: 8%;
    bottom: -28px;
    color: #398bb1;
    font-size: 10rem;
    opacity: .11;
    pointer-events: none;
}

.hero-icon {
    width: 48px;
    height: 48px;
    margin: 0 auto 10px;
    border-radius: 14px;
    background: #fff4e9;
    border: 1px solid #f3c9a6;
    color: #e78335;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 1.35rem;
}

.hero-badge {
    display: inline-flex;
    align-items: center;
    padding: 7px 14px;
    border-radius: 50px;
    background: rgba(255, 255, 255, .78);
    border: 1px solid #d2e4ed;
    color: #2d607e;
    font-size: 0.72rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    margin-bottom: 11px;
}

.hero-title {
    font-size: clamp(2rem, 3.2vw, 2.7rem);
    line-height: 1.14;
    font-weight: 800;
    letter-spacing: -0.035em;
    color: #142f4c;
    margin-bottom: 7px;
}

.hero-description {
    max-width: 680px;
    margin: 0 auto;
    color: #5d7482;
    font-size: 0.96rem;
    line-height: 1.55;
}

.hero-search {
    height: 54px;
    display: flex;
    align-items: center;
    position: relative;
    background: #ffffff;
    border: 1px solid #d6e4eb;
    border-radius: 14px;
    padding: 0 7px 0 16px;
    box-shadow: 0 9px 24px rgba(35, 77, 104, 0.10);
}

.hero-search > i {
    color: #6c757d;
    font-size: 1.05rem;
    margin-right: 12px;
    color: #65819a;
}

.hero-search input {
    flex: 1;
    height: 100%;
    border: 0;
    outline: 0;
    color: #212529;
    font-size: 0.9rem;
    background: transparent;
}

.hero-search input::placeholder {
    color: #9aa1aa;
}

.hero-search button {
    flex: 0 0 auto;
}

.hero-search .search-submit {
    height: 42px;
    padding: 0 20px;
    border: 0;
    border-radius: 10px;
    color: #fff;
    background: #1682b7;
    font-size: .85rem;
    font-weight: 700;
}

.hero-search .search-submit:hover {
    background: #126f9e;
}

.hero-search .search-clear {
    width: 30px;
    height: 30px;
    margin-left: 6px;
    border: 0;
    border-radius: 50%;
    color: #718397;
    background: #eef4f7;
}

.university-filter-pills {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 8px;
    margin-top: 12px;
}

.university-filter-pills button {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    min-height: 36px;
    padding: 7px 14px;
    border: 1px solid transparent;
    border-radius: 999px;
    color: #49647c;
    background: rgba(255,255,255,.82);
    font-size: .76rem;
    font-weight: 650;
    box-shadow: 0 3px 10px rgba(35,77,104,.04);
    transition: .18s ease;
}

.university-filter-pills button:hover,
.university-filter-pills button.active {
    border-color: #c6e0ed;
    color: #23698f;
    background: #fff;
    box-shadow: 0 5px 14px rgba(35,77,104,.09);
}

.university-filter-pills .filter-toggle .bi-chevron-down {
    margin-left: 2px;
    font-size: .65rem;
}

/*
|--------------------------------------------------------------------------
| CONTEÚDO
|--------------------------------------------------------------------------
*/

.universities-content {
    padding: 32px 0 56px;
}

.section-heading {
    margin-bottom: 18px;
}

.section-label {
    display: inline-flex;
    align-items: center;
    color: #2d607e;
    font-size: 0.73rem;
    font-weight: 800;
    letter-spacing: 0.1em;
    margin-bottom: 10px;
}

.section-heading h2 {
    font-size: clamp(1.35rem, 2vw, 1.7rem);
    font-weight: 800;
    color: #173653;
    margin-bottom: 5px;
}

.section-heading p {
    color: #718397;
    font-size: .88rem;
    margin-bottom: 0;
}

.university-counter {
    display: flex;
    align-items: baseline;
    gap: 9px;
    padding: 9px 14px;
    border-radius: 16px;
    background: #ffffff;
    border: 1px solid #e9edf3;
    box-shadow: 0 5px 16px rgba(35, 77, 104, 0.05);
}

.university-counter strong {
    display: grid;
    width: 34px;
    height: 34px;
    place-items: center;
    border-radius: 9px;
    color: #23698f;
    background: #e5f2f8;
    font-size: 1rem;
}

.university-counter span {
    color: #718397;
    font-size: 0.78rem;
}

/*
|--------------------------------------------------------------------------
| CARD UNIVERSIDADE
|--------------------------------------------------------------------------
*/

.university-card {
    height: 100%;
    min-height: 190px;
    display: flex;
    flex-direction: column;
    background: #ffffff;
    border: 1px solid #e9edf3;
    border-radius: 16px;
    overflow: hidden;
    cursor: pointer;
    box-shadow: 0 7px 22px rgba(35, 77, 104, 0.065);
    transition:
        transform 0.25s ease,
        box-shadow 0.25s ease,
        border-color 0.25s ease;
}

.university-card:hover {
    transform: translateY(-3px);
    border-color: rgba(45, 96, 126, 0.25);
    box-shadow: 0 18px 45px rgba(20, 36, 60, 0.11);
}

.university-card-top {
    min-height: 62px;
    padding: 14px 16px 0;
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    background:
        linear-gradient(
            135deg,
            #ffffff,
            #ffffff
        );
}

.university-logo-wrapper {
    width: 50px;
    height: 50px;
    border-radius: 12px;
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
    color: #e78335;
    font-size: 1.45rem;
}

.university-status {
    padding: 6px 10px;
    border-radius: 50px;
    background: #e5f7ee;
    color: #198754;
    font-size: 0.7rem;
    font-weight: 700;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05);
}

.university-card-body {
    padding: 7px 16px 12px;
    display: flex;
    flex: 1;
    flex-direction: column;
}

.university-short-name {
    color: #526f88;
    font-size: 0.73rem;
    font-weight: 800;
    letter-spacing: 0.08em;
    margin-bottom: 4px;
}

.university-card-body h3 {
    color: #173653;
    font-size: 1rem;
    font-weight: 750;
    line-height: 1.2;
    margin-bottom: 9px;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
}

.university-card-meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 7px 13px;
    color: #718397;
    font-size: .73rem;
}

.university-card-meta span,
.university-card-meta a {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    color: inherit;
    white-space: nowrap;
}

.university-card-meta i {
    color: #55748e;
    font-size: .82rem;
}

.university-card-meta a {
    color: #55748e;
    text-decoration: none;
}

.university-card-meta a:hover {
    color: #1682b7;
}

.university-card-footer {
    padding: 0 16px 14px;
}

.university-card-action {
    display: flex;
    align-items: center;
    justify-content: center;
    position: relative;
    width: 100%;
    min-height: 40px;
    padding: 8px 36px;
    border: 0;
    border-radius: 10px;
    color: #287397;
    background: #edf6fb;
    font-size: .78rem;
    font-weight: 750;
    transition: .18s ease;
}

.university-card-action i {
    position: absolute;
    right: 14px;
}

.university-card-action:hover {
    color: #fff;
    background: #1682b7;
}

.universities-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    grid-auto-rows: 1fr;
    gap: 16px;
}

.university-grid-item { min-width: 0; }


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
    color: #2d607e;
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
            #2d607e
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
    color: #2d607e;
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
    color: #2d607e;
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
    color: #2d607e;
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
    color: #2d607e;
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
    border-color: rgba(45, 96, 126, 0.35);
    box-shadow: 0 7px 20px rgba(45, 96, 126, 0.07);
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
    color: #2d607e;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 1.2rem;
}

.course-info {
    flex: 1;
}

.course-code {
    color: #2d607e;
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

.subject-card-locked {
    cursor: pointer;
    transition: 0.18s ease;
}

.subject-card-locked:hover {
    border-color: #9cc9c2;
    background: #f6fbfa;
    transform: translateY(-2px);
}

.subject-number {
    width: 32px;
    height: 32px;
    flex-shrink: 0;
    border-radius: 9px;
    background: #eef5ff;
    color: #2d607e;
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
            #2d607e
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
        padding: 30px 0 24px;
    }

    .hero-title {
        font-size: clamp(1.7rem, 5vw, 2.15rem);
    }

    .universities-content {
        padding: 32px 0 48px;
    }

    .university-card-top {
        min-height: 62px;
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

    .universities-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 12px;
    }

    .university-card {
        aspect-ratio: auto;
        min-height: 215px;
    }
}

@media (max-width: 480px) {

    .universities-grid {
        grid-template-columns: 1fr;
    }

    .university-card {
        min-height: 205px;
    }

    .hero-search {
        height: 50px;
    }

    .university-card-body {
        padding: 7px 14px 10px;
    }

    .university-card-footer {
        padding: 0 14px 12px;
    }

    .hero-search .search-submit {
        height: 38px;
        padding: 0 12px;
        font-size: .75rem;
    }

    .hero-landmark {
        display: none;
    }
}
</style>


