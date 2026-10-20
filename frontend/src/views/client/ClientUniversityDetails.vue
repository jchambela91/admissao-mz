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

const loading = ref(true);
const error = ref("");
const search = ref("");

const client = computed(() => authStore.client);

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

const openFaculty = (faculty) => {
    router.push({
        name: "ClientFacultyDetails",
        params: { id: faculty.id }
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

        await Promise.all([loadUniversity(), loadFaculties()]);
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
                            {{ university?.description || "Faculdades desta universidade" }}
                        </p>
                    </div>
                </div>
            </div>

            <!-- PESQUISA -->
            <div
                v-if="!loading && !error && faculties.length > 0"
                class="input-group mb-4 shadow-sm"
            >
                <span class="input-group-text bg-white">
                    <i class="bi bi-search"></i>
                </span>

                <input
                    v-model="search"
                    type="search"
                    class="form-control"
                    placeholder="Pesquisar faculdade ou curso..."
                    aria-label="Pesquisar faculdade"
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

            <!-- SEM FACULDADES -->
            <div v-else-if="faculties.length === 0" class="empty-state text-center py-5">
                <div class="fs-1 text-muted mb-3">
                    <i class="bi bi-bank"></i>
                </div>

                <h4>Nenhuma faculdade disponível</h4>

                <p class="text-muted">
                    Ainda não existem faculdades registadas nesta universidade.
                </p>
            </div>

            <!-- PESQUISA SEM RESULTADO -->
            <div
                v-else-if="filteredFaculties.length === 0"
                class="empty-state text-center py-5"
            >
                <div class="fs-1 text-muted mb-3">
                    <i class="bi bi-search"></i>
                </div>

                <h4>Nenhuma faculdade encontrada</h4>

                <p class="text-muted">
                    Não encontramos resultados para
                    <strong>"{{ search }}"</strong>.
                </p>

                <button class="btn btn-outline-primary" @click="clearSearch">
                    Limpar pesquisa
                </button>
            </div>

            <!-- FACULDADES -->
            <div v-else class="row g-3 catalog-grid">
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
