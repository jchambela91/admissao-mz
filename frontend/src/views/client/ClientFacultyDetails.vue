<script setup>
import { ref, onMounted, computed } from "vue";
import { useRoute, useRouter } from "vue-router";
import api from "../../services/api.js";
import { useClientAuthStore } from "../../stores/clientAuthStore.js";
import logoAdmissao from "../../assets/logo-admissao.jpeg";

const route = useRoute();
const router = useRouter();
const authStore = useClientAuthStore();

const facultyId = route.params.id;

const faculty = ref(null);
const courses = ref([]);

const loading = ref(true);
const error = ref("");
const search = ref("");

const client = computed(() => authStore.client);

const totalSubjects = computed(() =>
    courses.value.reduce(
        (total, course) =>
            total + (Array.isArray(course.subjects) ? course.subjects.length : 0),
        0
    )
);

const facultyLocation = computed(() => {
    const stored = String(faculty.value?.location || "").trim();

    if (stored) return stored;

    // Compatibilidade com registos antigos: algumas escolas
    // trazem a localidade no próprio nome.
    const name = String(faculty.value?.name || "");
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
        faculty.value?.university?.short_name || ""
    ).toUpperCase();

    return ["UEM", "UP"].includes(university) ? "Maputo" : "";
});

const filteredCourses = computed(() => {
    const term = search.value.trim().toLowerCase();

    if (!term) return courses.value;

    return courses.value.filter((course) => {
        const name = String(course.name || "").toLowerCase();
        const shortName = String(course.short_name || "").toLowerCase();
        const description = String(course.description || "").toLowerCase();

        return (
            name.includes(term) ||
            shortName.includes(term) ||
            description.includes(term)
        );
    });
});

const clearSearch = () => {
    search.value = "";
};

const loadFaculty = async () => {
    try {
        const response = await api.get(`/faculties/${facultyId}`);
        faculty.value =
            response.data.faculty ||
            response.data ||
            null;
    } catch (err) {
        console.error("Erro ao carregar faculdade:", err);
        error.value =
            err.response?.data?.message ||
            "Não foi possível carregar a faculdade.";
    }
};

const loadCourses = async () => {
    try {
        const response = await api.get(`/courses/faculty/${facultyId}`);
        courses.value =
            response.data.courses ||
            response.data ||
            [];
    } catch (err) {
        console.error("Erro ao carregar cursos:", err);
        error.value =
            err.response?.data?.message ||
            "Não foi possível carregar os cursos.";
    }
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

        await Promise.all([loadFaculty(), loadCourses()]);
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
                    v-if="faculty"
                    :to="{
                        name: 'ClientUniversityDetails',
                        params: { id: faculty.university_id }
                    }"
                    class="text-decoration-none small"
                >
                    <i class="bi bi-arrow-left me-1"></i>
                    {{ faculty.university?.name || "Universidade" }}
                </router-link>

                <div class="d-flex align-items-center gap-3 mt-2">
                    <div
                        class="rounded-3 bg-primary-subtle text-primary d-flex align-items-center justify-content-center"
                        style="width: 64px; height: 64px"
                    >
                        <i class="bi bi-bank fs-3"></i>
                    </div>

                    <div>
                        <h2 class="fw-bold mb-1">
                            {{ faculty?.name || "Faculdade" }}
                        </h2>

                        <div
                            v-if="!loading && !error"
                            class="d-flex flex-wrap align-items-center gap-2 mt-2"
                        >
                            <span class="badge rounded-pill text-bg-light border">
                                <i class="bi bi-collection me-1"></i>
                                {{ courses.length }}
                                {{ courses.length === 1 ? "curso" : "cursos" }}
                            </span>

                            <span class="badge rounded-pill text-bg-light border">
                                <i class="bi bi-journal-bookmark me-1"></i>
                                {{ totalSubjects }}
                                {{ totalSubjects === 1 ? "disciplina" : "disciplinas" }}
                            </span>
                        </div>

                        <p class="text-muted mb-0 mt-2">
                            {{ faculty?.description || "Cursos desta faculdade" }}
                        </p>
                    </div>
                </div>
            </div>

            <!-- TÍTULO DOS CURSOS + LOCALIZAÇÃO -->
            <div
                v-if="!loading && !error && courses.length > 0"
                class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3"
            >
                <h5 class="fw-bold mb-0">Cursos disponíveis</h5>

                <span
                    v-if="facultyLocation"
                    class="badge rounded-pill text-bg-light border px-3 py-2"
                >
                    <i class="bi bi-geo-alt-fill me-1 text-primary"></i>
                    {{ facultyLocation }}
                </span>
            </div>

            <!-- PESQUISA -->
            <div
                v-if="!loading && !error && courses.length > 0"
                class="input-group mb-4 shadow-sm"
            >
                <span class="input-group-text bg-white">
                    <i class="bi bi-search"></i>
                </span>

                <input
                    v-model="search"
                    type="search"
                    class="form-control"
                    placeholder="Pesquisar curso..."
                    aria-label="Pesquisar curso"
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

            <!-- SEM CURSOS -->
            <div v-else-if="courses.length === 0" class="text-center py-5">
                <div class="fs-1 text-muted mb-3">
                    <i class="bi bi-journal-text"></i>
                </div>

                <h4>Nenhum curso disponível</h4>

                <p class="text-muted">
                    Ainda não existem cursos registados nesta faculdade.
                </p>
            </div>

            <!-- PESQUISA SEM RESULTADO -->
            <div
                v-else-if="filteredCourses.length === 0"
                class="text-center py-5"
            >
                <div class="fs-1 text-muted mb-3">
                    <i class="bi bi-search"></i>
                </div>

                <h4>Nenhum curso encontrado</h4>

                <p class="text-muted">
                    Não encontramos resultados para
                    <strong>"{{ search }}"</strong>.
                </p>

                <button class="btn btn-outline-primary" @click="clearSearch">
                    Limpar pesquisa
                </button>
            </div>

            <!-- CURSOS -->
            <div v-else class="row g-3 catalog-grid">
                <div
                    v-for="course in filteredCourses"
                    :key="course.id"
                    class="col-xl-3 col-md-6"
                >
                    <div class="card h-100 border-0 shadow-sm catalog-card">
                        <div class="card-body p-3">
                            <div class="d-flex align-items-center mb-3">
                                <div
                                    class="rounded-circle bg-success-subtle text-success d-flex align-items-center justify-content-center me-3"
                                    style="width: 48px; height: 48px"
                                >
                                    <i class="bi bi-journal-text"></i>
                                </div>

                                <div>
                                    <h5 class="fw-bold mb-0">
                                        {{ course.name }}
                                    </h5>

                                    <small class="text-muted">
                                        {{ course.short_name || "CURSO" }}
                                    </small>
                                </div>
                            </div>

                            <p class="text-muted small">
                                {{ course.description || "Estude as disciplinas deste curso." }}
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
