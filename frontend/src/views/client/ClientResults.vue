<script setup>
import { computed, onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import api from "../../services/api.js";
import ClientHeader from "../../components/client/ClientHeader.vue";

const router = useRouter();
const attempts = ref([]);
const loading = ref(true);
const error = ref("");

const results = computed(() => attempts.value.filter(
    (attempt) => attempt.status !== "in_progress"
));

const loadResults = async () => {
    loading.value = true;
    error.value = "";
    try {
        const response = await api.get("/exam-attempts/my");
        attempts.value = response.data.attempts || [];
    } catch (err) {
        error.value = err.response?.data?.message || "Não foi possível carregar os seus resultados.";
    } finally {
        loading.value = false;
    }
};

const openResult = (attempt) => router.push({
    name: "ClientExamResult",
    params: { attemptId: attempt.id }
});

const formatDate = (value) => value
    ? new Date(value).toLocaleString("pt-MZ", {
        day: "2-digit", month: "2-digit", year: "numeric",
        hour: "2-digit", minute: "2-digit"
    })
    : "—";

const statusLabel = (status) => ({
    submitted: "Submetido",
    expired: "Tempo esgotado",
    cancelled: "Cancelado"
}[status] || status || "—");

const statusClass = (status) => ({
    submitted: "text-bg-success",
    expired: "text-bg-danger",
    cancelled: "text-bg-secondary"
}[status] || "text-bg-secondary");

onMounted(loadResults);
</script>

<template>
    <div class="results-page">
        <ClientHeader />
        <main class="container py-4">
        <header class="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
            <div>
                <span class="text-primary small fw-bold text-uppercase">Área do estudante</span>
                <h1 class="h2 fw-bold mb-1">Meus resultados</h1>
                <p class="text-muted mb-0">Consulte o desempenho das tentativas concluídas.</p>
            </div>
            <div class="d-flex gap-2">
                <button class="btn btn-sm btn-outline-primary" :disabled="loading" @click="loadResults">
                    <i class="bi bi-arrow-clockwise me-1"></i>Actualizar
                </button>
                <button class="btn btn-sm btn-primary" @click="router.push({ name: 'ClientDashboard' })">
                    <i class="bi bi-house me-1"></i>Painel
                </button>
            </div>
        </header>

        <div v-if="error" class="alert alert-danger">{{ error }}</div>
        <div v-else-if="loading" class="text-center py-5"><span class="spinner-border text-primary"></span></div>
        <section v-else class="card border-0 shadow-sm results-card">
            <div class="card-header bg-white border-0 px-4 pt-4">
                <h2 class="h5 fw-bold mb-1">Histórico de tentativas concluídas</h2>
                <p class="text-muted small mb-0">{{ results.length }} resultado(s)</p>
            </div>
            <div v-if="!results.length" class="text-center text-muted py-5 px-3">
                Ainda não há resultados concluídos. Depois de terminar um exame, o resultado aparecerá aqui.
            </div>
            <div v-else class="table-responsive">
                <table class="table table-hover align-middle mb-0">
                    <thead><tr><th class="ps-4">Exame</th><th>Data</th><th>Estado</th><th>Nota</th><th>Acção</th></tr></thead>
                    <tbody>
                        <tr v-for="attempt in results" :key="attempt.id">
                            <td class="ps-4"><strong>{{ attempt.exam?.title || 'Exame' }}</strong><small class="d-block text-muted">{{ attempt.exam?.year || '' }}</small></td>
                            <td>{{ formatDate(attempt.submitted_at || attempt.started_at) }}</td>
                            <td><span class="badge" :class="statusClass(attempt.status)">{{ statusLabel(attempt.status) }}</span></td>
                            <td><strong>{{ Number(attempt.percentage || 0) }}%</strong><small class="d-block text-muted">{{ attempt.correct_answers || 0 }}/{{ attempt.total_questions || 0 }} corretas</small></td>
                            <td><button class="btn btn-sm btn-outline-primary" @click="openResult(attempt)"><i class="bi bi-clipboard-data me-1"></i>Ver resultado</button></td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </section>
        </main>
    </div>
</template>

<style scoped>
.results-page { min-height: 100vh; }
.results-card { overflow: hidden; border-radius: 16px; }
.results-card th { color: #667085; font-size: .76rem; font-weight: 700; text-transform: uppercase; }
.results-card td { font-size: .88rem; }
</style>
