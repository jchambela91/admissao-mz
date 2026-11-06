<script setup>
import { ref, onMounted, computed } from "vue";
import { useRoute, useRouter } from "vue-router";
import api from "../../services/api.js";
import { useClientAuthStore } from "../../stores/clientAuthStore.js";
import logoAdmissao from "../../assets/logo-admissao.jpeg";

const route = useRoute();
const router = useRouter();
const authStore = useClientAuthStore();

const universityId = route.params.id;

const university = ref(null);
const faculties = ref([]);
const courses = ref([]);

const loading = ref(true);
const error = ref("");
const search = ref("");

const client = computed(() => authStore.client);

/*
| Cursos que não pertencem a nenhuma faculdade (instituições de
| nível médio, como o ISCISA, organizam-se por qualificações).
*/
const standaloneCourses = computed(() =>
    courses.value.filter((course) => !course.faculty_id && !course.faculty)
);

const hasFaculties = computed(() => faculties.value.length > 0);

const coursesTitle = computed(() =>
    hasFaculties.value ? "Cursos sem faculdade" : "Qualificações"
);

const filteredFaculties = computed(() => {
    const term = search.value.trim().toLowerCase();

    if (!term) return faculties.value;

    return faculties.value.filter((faculty) => {
        const name = String(faculty.name || "").toLowerCase();
        const description = String(faculty.description || "").toLowerCase();
        const courses = Array.isArray(faculty.courses)
            ? faculty.courses.some((course) =>
                String(course.name || "").toLowerCase().includes(term)
            )
            : false;

        return (
            name.includes(term) ||
            description.includes(term) ||
            courses
        );
    });
});

const filteredCourses = computed(() => {
    const term = search.value.trim().toLowerCase();

    if (!term) return standaloneCourses.value;

    return standaloneCourses.value.filter((course) => {
        const name = String(course.name || "").toLowerCase();
        const description = String(course.description || "").toLowerCase();

        return name.includes(term) || description.includes(term);
    });
});

const nothingToShow = computed(() =>
    !loading.value &&
    !error.value &&
    filteredFaculties.value.length === 0 &&
    filteredCourses.value.length === 0
);

const courseSubjectsLabel = (course) => {
    const list = Array.isArray(course.subjects) ? course.subjects : [];

    if (!list.length) return "Sem disciplinas de exame";

    return list.map((subject) => subject.name).join(" + ");
};

const clearSearch = () => {
    search.value = "";
};

const loadUniversity = async () => {
    try {
        const response = await api.get(`/universities/${universityId}`);
        university.value =
            response.data.university ||
            response.data ||
            null;
    } catch (err) {
        console.error("Erro ao carregar universidade:", err);
        error.value =
            err.response?.data?.message ||
            "Não foi possível carregar a universidade.";
    }
};

const loadFaculties = async () => {
    try {
        const response = await api.get(
            `/faculties/university/${universityId}`
        );

        faculties.value =
            response.data.faculties ||
            response.data ||
            [];
    } catch (err) {
        console.error("Erro ao carregar faculdades:", err);
        error.value =
            err.response?.data?.message ||
            "Não foi possível carregar as faculdades.";
    }
};

const loadCourses = async () => {
    try {
        const response = await api.get(
            `/courses/university/${universityId}`
        );

        courses.value =
            response.data.courses ||
            response.data ||
            [];
    } catch (err) {
        console.error("Erro ao carregar cursos:", err);
        error.value =
            error.value ||
            err.response?.data?.message ||
            "Não foi possível carregar os cursos.";
    }
};

const openFaculty = (faculty) => {
    router.push({
        name: "ClientFacultyDetails",
        params: { id: faculty.id }
    });
};

const openCourse = (course) => {
    router.push({
        name: "ClientCourseDetails",
        params: { id: course.id }
    });
};

const logout = async () => {
    const confirmed = window.confirm("Deseja realmente terminar a sessão?");
    if (!confirmed) return;

    authStore.logout();
    router.push({ name: "ClientLogin" });
};

onMounted(async () => {
    loading.value = true;

    try {
        if (!authStore.client && authStore.token) {
            await authStore.getMe();
        }

        await Promise.all([
            loadUniversity(),
            loadFaculties(),
            loadCourses()
        ]);
    } catch (err) {
        console.error(err);
    } finally {
        loading.value = false;
    }
});
</script>

<template>
    <div class="client-page bg-light min-vh-100">
        <!-- NAVBAR -->
        <nav class="navbar bg-white shadow-sm">
            <div class="container-fluid px-4">
                <router-link
                    :to="{ name: 'ClientDashboard' }"
                    class="navbar-brand fw-bold text-primary"
                >
                    <img :src="logoAdmissao" alt="Admissão MZ" class="detail-brand-logo">
                </router-link>

                <div class="d-flex align-items-center gap-2">
                    <span class="text-muted small d-none d-md-inline">
                        {{ client?.name || "Estudante" }}
                    </span>

                    <button
                        class="btn btn-outline-secondary btn-sm"
                        @click="logout"
                    >
                        <i class="bi bi-box-arrow-right me-1"></i>
                        Sair
                    </button>
                </div>
            </div>
        </nav>

        <main class="container py-5">
            <!-- HEADER -->
            <div class="mb-4">
                <router-link
                    :to="{ name: 'ClientDashboard' }"
                    class="text-decoration-none small"
                >
                    <i class="bi bi-arrow-left me-1"></i>
                    Universidades
                </router-link>

                <div class="d-flex align-items-center gap-3 mt-2">
                    <div
                        class="rounded-3 bg-primary-subtle text-primary d-flex align-items-center justify-content-center"
                        style="width: 64px; height: 64px"
                    >
                        <i class="bi bi-buildings-fill fs-3"></i>
                    </div>

                    <div>
                        <h2 class="fw-bold mb-1">
                            {{ university?.name || "Universidade" }}
                        </h2>

                        <p class="text-muted mb-0">
                            {{
                                university?.description ||
                                (hasFaculties
                                    ? "Faculdades desta universidade"
                                    : "Qualificações desta instituição")
                            }}
                        </p>
                    </div>
                </div>
            </div>

            <!-- PESQUISA -->
            <div
                v-if="!loading && !error && (faculties.length > 0 || standaloneCourses.length > 0)"
                class="input-group mb-4 shadow-sm"
            >
                <span class="input-group-text bg-white">
                    <i class="bi bi-search"></i>
                </span>

                <input
                    v-model="search"
                    type="search"
                    class="form-control"
                    placeholder="Pesquisar faculdade, curso ou qualificação..."
                    aria-label="Pesquisar faculdade ou curso"
                >

                <button
                    v-if="search"
                    type="button"
                    class="btn btn-outline-secondary"
                    aria-label="Limpar pesquisa"
                    @click="clearSearch"
                >
                    <i class="bi bi-x-lg"></i>
                </button>
            </div>

            <!-- LOADING -->
            <div v-if="loading" class="text-center py-5">
                <div class="spinner-border"></div>
            </div>

            <!-- ERRO -->
            <div v-else-if="error" class="alert alert-danger">
                <i class="bi bi-exclamation-triangle me-2"></i>
                {{ error }}
            </div>

            <!-- SEM FACULDADES NEM CURSOS -->
            <div v-else-if="nothingToShow && !search" class="empty-state text-center py-5">
                <div class="fs-1 text-muted mb-3">
                    <i class="bi bi-bank"></i>
                </div>

                <h4>Sem oferta formativa registada</h4>

                <p class="text-muted">
                    Ainda não existem faculdades nem qualificações registadas nesta instituição.
                </p>
            </div>

            <!-- PESQUISA SEM RESULTADO -->
            <div
                v-else-if="nothingToShow"
                class="empty-state text-center py-5"
            >
                <div class="fs-1 text-muted mb-3">
                    <i class="bi bi-search"></i>
                </div>

                <h4>Nenhum resultado encontrado</h4>

                <p class="text-muted">
                    Não encontramos resultados para
                    <strong>"{{ search }}"</strong>.
                </p>

                <button class="btn btn-outline-primary" @click="clearSearch">
                    Limpar pesquisa
                </button>
            </div>

            <template v-else>
                <!-- FACULDADES -->
                <div
                    v-if="filteredFaculties.length > 0"
                    class="row g-3 catalog-grid"
                >
                    <div
                        v-for="faculty in filteredFaculties"
                        :key="faculty.id"
                        class="col-xl-3 col-md-6"
                    >
                        <div class="card h-100 border-0 shadow-sm catalog-card">
                            <div class="card-body p-3">
                                <div class="d-flex align-items-center mb-3">
                                    <div
                                        class="rounded-circle bg-primary-subtle text-primary d-flex align-items-center justify-content-center me-3"
                                        style="width: 48px; height: 48px"
                                    >
                                        <i class="bi bi-bank"></i>
                                    </div>

                                    <div>
                                        <h5 class="fw-bold mb-0">
                                            {{ faculty.name }}
                                        </h5>

                                        <small class="text-muted">
                                            {{ faculty.courses?.length || 0 }} curso(s)
                                        </small>
                                    </div>
                                </div>

                                <p class="text-muted small">
                                    {{
                                        faculty.description ||
                                        "Explore os cursos desta faculdade."
                                    }}
                                </p>

                                <button
                                    class="btn btn-primary w-100"
                                    @click="openFaculty(faculty)"
                                >
                                    Ver cursos
                                    <i class="bi bi-arrow-right ms-2"></i>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- QUALIFICAÇÕES / CURSOS FORA DE FACULDADE -->
                <section v-if="filteredCourses.length > 0" :class="{ 'mt-5': filteredFaculties.length }"
                >
                    <div class="d-flex align-items-center justify-content-between mb-3">
                        <h4 class="fw-bold mb-0">
                            {{ coursesTitle }}
                        </h4>

                        <small class="text-muted">
                            {{ filteredCourses.length }}
                            {{ filteredCourses.length === 1 ? "qualificação" : "qualificações" }}
                        </small>
                    </div>

                    <div class="row g-3 catalog-grid">
                        <div
                            v-for="course in filteredCourses"
                            :key="course.id"
                            class="col-xl-3 col-md-6"
                        >
                            <div class="card h-100 border-0 shadow-sm catalog-card">
                                <div class="card-body p-3">
                                    <div class="d-flex align-items-center mb-3">
                                        <div
                                            class="rounded-circle bg-primary-subtle text-primary d-flex align-items-center justify-content-center me-3"
                                            style="width: 48px; height: 48px"
                                        >
                                            <i class="bi bi-mortarboard-fill"></i>
                                        </div>

                                        <div>
                                            <h5 class="fw-bold mb-0">
                                                {{ course.name }}
                                            </h5>

                                            <small class="text-muted">
                                                {{ courseSubjectsLabel(course) }}
                                            </small>
                                        </div>
                                    </div>

                                    <p class="text-muted small">
                                        {{
                                            course.description ||
                                            "Consulte as disciplinas desta qualificação."
                                        }}
                                    </p>

                                    <button
                                        class="btn btn-primary w-100"
                                        @click="openCourse(course)"
                                    >
                                        Ver disciplinas
                                        <i class="bi bi-arrow-right ms-2"></i>
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>
            </template>
        </main>
    </div>
</template>

<style scoped>
.detail-brand-logo { display: block; width: 130px; height: 58px; object-fit: contain; }
.catalog-card { border-radius: 16px; transition: transform .2s ease, box-shadow .2s ease; }
.catalog-card:hover { transform: translateY(-3px); box-shadow: 0 12px 26px #18223018 !important; }
.catalog-card h5 { font-size: .98rem; }
.catalog-card p { min-height: 2.4em; font-size: .78rem; }
.catalog-card .btn { font-size: .82rem; padding: .45rem .7rem; }
.catalog-grid .rounded-circle { background: #eaf4f8 !important; color: #2d607e !important; }
</style>
