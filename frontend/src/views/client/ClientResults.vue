<script setup>
import { computed, nextTick, onMounted, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import api from "../../services/api.js";
import ClientHeader from "../../components/client/ClientHeader.vue";

const router = useRouter();
const route = useRoute();
const attempts = ref([]);
const loading = ref(true);
const refreshing = ref(false);
const error = ref("");
const selectedYear = ref("all");

const completed = computed(() => attempts.value.filter((attempt) => attempt.status !== "in_progress" && attempt.status !== "cancelled"));

const availableYears = computed(() => [...new Set(completed.value.map((attempt) => attempt.exam?.year).filter(Boolean))].sort((a, b) => b - a));

const filtered = computed(() => selectedYear.value === "all"
    ? completed.value
    : completed.value.filter((attempt) => String(attempt.exam?.year) === String(selectedYear.value)));

const examsTaken = computed(() => filtered.value.length);

const averageScore = computed(() => {
    if (!filtered.value.length) return 0;
    return filtered.value.reduce((sum, attempt) => sum + Number(attempt.percentage || 0), 0) / filtered.value.length;
});

const bestAttempt = computed(() => filtered.value.reduce((best, attempt) => {
    if (!best) return attempt;
    return Number(attempt.percentage || 0) > Number(best.percentage || 0) ? attempt : best;
}, null));

const bestScore = computed(() => Number(bestAttempt.value?.percentage || 0));

const evolution = computed(() => [...filtered.value]
    .sort((a, b) => new Date(a.submitted_at || a.started_at) - new Date(b.submitted_at || b.started_at))
    .slice(-8));

const subjectPerformance = computed(() => {
    const map = new Map();

    filtered.value.forEach((attempt) => {
        const name = attempt.exam?.subject?.name || attempt.exam?.title || "Exame";
        if (!map.has(name)) map.set(name, []);
        map.get(name).push(Number(attempt.percentage || 0));
    });

    return [...map.entries()]
        .map(([name, scores]) => ({
            name,
            attempts: scores.length,
            average: scores.reduce((sum, score) => sum + score, 0) / scores.length
        }))
        .sort((a, b) => b.average - a.average);
});

const reports = computed(() => ({
    completed: filtered.value.length,
    best: Math.round(bestScore.value),
    average: Math.round(averageScore.value),
    subjects: subjectPerformance.value.length
}));

const loadResults = async (refresh = false) => {
    if (refresh) refreshing.value = true;
    else loading.value = true;
    error.value = "";

    try {
        const response = await api.get("/exam-attempts/my");
        attempts.value = response.data.attempts || [];
    } catch (err) {
        error.value = err.response?.data?.message || "Não foi possível carregar os seus resultados.";
    } finally {
        loading.value = false;
        refreshing.value = false;
    }
};

const openResult = (attempt) => router.push({
    name: attempt.status === "in_progress" ? "ClientExamRunner" : "ClientExamResult",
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
    cancelled: "Cancelado",
    in_progress: "Em curso"
}[status] || status || "—");

const statusClass = (status) => ({
    submitted: "text-bg-success",
    expired: "text-bg-danger",
    cancelled: "text-bg-secondary",
    in_progress: "text-bg-warning"
}[status] || "text-bg-secondary");

const scoreClass = (value) => {
    const score = Number(value || 0);
    if (score >= 75) return "good";
    if (score >= 50) return "medium";
    return "low";
};

const scrollToSection = (section) => {
    if (!section) return;
    nextTick(() => {
        document.getElementById(`${section}-section`)?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
};

onMounted(async () => {
    await loadResults();
    if (route.query.section) scrollToSection(route.query.section);
});
</script>

<template>
    <div class="results-page">
        <ClientHeader />

        <main class="results-content">
            <header class="results-head">
                <div>
                    <span class="eyebrow">ÁREA DO ESTUDANTE</span>
                    <h1>Meus resultados</h1>
                    <p>Histórico, desempenho por disciplina e relatórios das suas tentativas.</p>
                </div>

                <div class="head-actions">
                    <label class="year-filter">
                        <i class="bi bi-calendar3"></i>
                        <select v-model="selectedYear" aria-label="Filtrar por ano">
                            <option value="all">Todos os anos</option>
                            <option v-for="year in availableYears" :key="year" :value="year">{{ year }}</option>
                        </select>
                    </label>
                    <button class="btn btn-sm btn-outline-primary" :disabled="loading || refreshing" @click="loadResults(true)">
                        <i class="bi bi-arrow-clockwise" :class="{ spin: loading || refreshing }"></i>
                        Atualizar
                    </button>
                    <button class="btn btn-sm btn-primary" @click="router.push({ name: 'ClientDashboard' })">
                        <i class="bi bi-house"></i>
                        Painel
                    </button>
                </div>
            </header>

            <div v-if="error" class="alert alert-danger">{{ error }}</div>

            <div v-if="loading" class="loading-state">
                <span class="spinner-border text-primary"></span>
                <p>A carregar os seus resultados...</p>
            </div>

            <template v-else>
                <section class="stats-grid">
                    <article class="stat-tile">
                        <span class="icon blue"><i class="bi bi-file-earmark-text"></i></span>
                        <div><strong>{{ examsTaken }}</strong><small>Exames realizados</small></div>
                    </article>
                    <article class="stat-tile">
                        <span class="icon green"><i class="bi bi-check2-circle"></i></span>
                        <div><strong>{{ reports.completed }}</strong><small>Tentativas concluídas</small></div>
                    </article>
                    <article class="stat-tile">
                        <span class="icon teal"><i class="bi bi-bar-chart-fill"></i></span>
                        <div><strong>{{ reports.average }}%</strong><small>Nota média</small></div>
                    </article>
                    <article class="stat-tile">
                        <span class="icon amber"><i class="bi bi-trophy"></i></span>
                        <div><strong>{{ reports.best }}%</strong><small>Melhor resultado</small></div>
                    </article>
                </section>

                <div v-if="!completed.length" class="empty-state">
                    <i class="bi bi-clipboard2-data"></i>
                    <h2>Ainda não tem resultados</h2>
                    <p>Realize o seu primeiro exame para começar a acompanhar o desempenho aqui.</p>
                    <button class="btn btn-primary" @click="router.push({ name: 'ClientExams' })">Ver exames disponíveis</button>
                </div>

                <template v-else>
                    <section id="performance-section" class="report-grid">
                        <article class="panel">
                            <div class="panel-head">
                                <div>
                                    <h2><i class="bi bi-graph-up-arrow"></i> Desempenho por disciplina</h2>
                                    <p>Média das tentativas concluídas em cada disciplina.</p>
                                </div>
                                <span>{{ reports.subjects }} disciplinas</span>
                            </div>

                            <div class="subject-list">
                                <div v-for="subject in subjectPerformance" :key="subject.name" class="subject-row">
                                    <div class="subject-row-head">
                                        <strong>{{ subject.name }}</strong>
                                        <span>{{ Math.round(subject.average) }}% · {{ subject.attempts }} tentativa(s)</span>
                                    </div>
                                    <div class="bar-track">
                                        <span :class="scoreClass(subject.average)" :style="{ width: `${Math.min(100, subject.average)}%` }"></span>
                                    </div>
                                </div>
                            </div>
                        </article>

                        <article class="panel">
                            <div class="panel-head">
                                <div>
                                    <h2><i class="bi bi-activity"></i> Evolução recente</h2>
                                    <p>Últimas {{ evolution.length }} tentativas no período.</p>
                                </div>
                            </div>

                            <div class="evolution-chart">
                                <div v-for="attempt in evolution" :key="attempt.id" class="evolution-bar" :title="`${attempt.percentage}%`">
                                    <span :class="scoreClass(attempt.percentage)" :style="{ height: `${Math.max(4, Number(attempt.percentage || 0))}%` }"></span>
                                    <small>{{ attempt.exam?.year || "" }}</small>
                                </div>
                            </div>

                            <div class="report-summary">
                                <div><small>Média</small><strong>{{ reports.average }}%</strong></div>
                                <div><small>Melhor</small><strong>{{ reports.best }}%</strong></div>
                                <div><small>Disciplinas</small><strong>{{ reports.subjects }}</strong></div>
                            </div>
                        </article>
                    </section>

                    <section id="history-section" class="panel history-panel">
                        <div class="panel-head">
                            <div>
                                <h2><i class="bi bi-clock-history"></i> Histórico de exames</h2>
                                <p>{{ filtered.length }} resultado(s) no período selecionado.</p>
                            </div>
                            <button class="btn btn-sm btn-outline-secondary" @click="router.push({ name: 'ClientExams' })">
                                Praticar mais
                            </button>
                        </div>

                        <div class="table-responsive">
                            <table class="results-table">
                                <thead>
                                    <tr>
                                        <th>Exame</th>
                                        <th>Disciplina</th>
                                        <th>Data</th>
                                        <th>Estado</th>
                                        <th>Nota</th>
                                        <th></th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <tr v-for="attempt in filtered" :key="attempt.id">
                                        <td>
                                            <strong>{{ attempt.exam?.title || "Exame" }}</strong>
                                            <small>{{ attempt.exam?.university?.short_name || "" }} {{ attempt.exam?.year || "" }}</small>
                                        </td>
                                        <td>{{ attempt.exam?.subject?.name || "—" }}</td>
                                        <td>{{ formatDate(attempt.submitted_at || attempt.started_at) }}</td>
                                        <td><span class="badge" :class="statusClass(attempt.status)">{{ statusLabel(attempt.status) }}</span></td>
                                        <td>
                                            <strong class="score" :class="scoreClass(attempt.percentage)">{{ Math.round(Number(attempt.percentage || 0)) }}%</strong>
                                            <small>{{ attempt.correct_answers || 0 }}/{{ attempt.total_questions || 0 }} corretas</small>
                                        </td>
                                        <td>
                                            <button class="btn btn-sm btn-outline-primary" @click="openResult(attempt)">
                                                Ver resultado
                                            </button>
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </section>
                </template>
            </template>
        </main>
    </div>
</template>

<style scoped>
.results-page { min-height: 100vh; background: #eef4f8; }
.results-content { max-width: 1240px; margin: 0 auto; padding: 22px 22px 50px; }
.results-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-end; gap: 14px; margin-bottom: 16px; padding: 20px 22px; border: 1px solid #e0e9f0; border-radius: 16px; background: #fff; }
.eyebrow { color: #319c8e; font-size: .62rem; font-weight: 800; letter-spacing: 1.3px; }
.results-head h1 { margin: 3px 0 2px; color: #173653; font-size: 1.45rem; font-weight: 800; }
.results-head p { margin: 0; color: #7a8f9f; font-size: .78rem; }
.head-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 7px; }
.head-actions .btn { display: inline-flex; align-items: center; gap: 5px; font-size: .74rem; font-weight: 700; }
.year-filter { display: flex; align-items: center; gap: 6px; padding: 5px 9px; border: 1px solid #dfe9f0; border-radius: 8px; color: #6c8294; }
.year-filter select { border: 0; outline: 0; color: #29445d; background: transparent; font-size: .74rem; font-weight: 650; }
.spin { animation: spin 1s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }

.stats-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; margin-bottom: 14px; }
.stat-tile { display: flex; align-items: center; gap: 10px; padding: 14px 16px; border: 1px solid #e0e9f0; border-radius: 13px; background: #fff; }
.icon { display: grid; width: 38px; height: 38px; place-items: center; border-radius: 9px; }
.icon.blue { color: #2d607e; background: #eaf4fa; }
.icon.green { color: #198754; background: #e9f8ef; }
.icon.teal { color: #1d7d72; background: #e8f7f4; }
.icon.amber { color: #b7791f; background: #fdf6e7; }
.stat-tile strong { display: block; color: #173653; font-size: 1.2rem; font-weight: 800; line-height: 1.1; }
.stat-tile small { color: #7a8f9f; font-size: .66rem; font-weight: 650; }

.report-grid { display: grid; grid-template-columns: 1.15fr .85fr; gap: 12px; margin-bottom: 12px; }
.panel { padding: 17px 18px; border: 1px solid #e0e9f0; border-radius: 14px; background: #fff; }
.panel-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-start; gap: 10px; margin-bottom: 13px; }
.panel-head h2 { display: flex; align-items: center; gap: 6px; margin: 0; color: #173653; font-size: .9rem; font-weight: 780; }
.panel-head h2 i { color: #319c8e; }
.panel-head p { margin: 3px 0 0; color: #8a9dae; font-size: .68rem; }
.panel-head > span { color: #8a9dae; font-size: .66rem; font-weight: 650; }

.subject-list { display: flex; flex-direction: column; gap: 11px; }
.subject-row-head { display: flex; justify-content: space-between; gap: 10px; margin-bottom: 4px; }
.subject-row-head strong { color: #29445d; font-size: .76rem; font-weight: 700; }
.subject-row-head span { color: #8a9dae; font-size: .66rem; }
.bar-track { height: 6px; overflow: hidden; border-radius: 999px; background: #eef3f7; }
.bar-track span { display: block; height: 100%; border-radius: 999px; }
.bar-track .good, .evolution-bar .good { background: #319c8e; }
.bar-track .medium, .evolution-bar .medium { background: #e3a12c; }
.bar-track .low, .evolution-bar .low { background: #d9534f; }

.evolution-chart { display: flex; align-items: flex-end; gap: 7px; height: 150px; padding: 6px 2px 0; border-bottom: 1px solid #eef3f7; }
.evolution-bar { display: flex; flex: 1; flex-direction: column; align-items: center; justify-content: flex-end; height: 100%; gap: 4px; }
.evolution-bar span { width: 100%; max-width: 30px; border-radius: 5px 5px 0 0; background: #2d607e; }
.evolution-bar small { color: #8a9dae; font-size: .55rem; }
.report-summary { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-top: 12px; }
.report-summary div { padding: 8px 10px; border-radius: 9px; background: #f6fafc; }
.report-summary small { display: block; color: #8a9dae; font-size: .58rem; font-weight: 700; text-transform: uppercase; }
.report-summary strong { color: #29445d; font-size: .9rem; }

.history-panel { padding: 17px 18px; }
.results-table { width: 100%; border-collapse: collapse; }
.results-table th { padding: 8px 10px; border-bottom: 1px solid #eef3f7; color: #8a9dae; font-size: .62rem; font-weight: 800; letter-spacing: .7px; text-align: left; text-transform: uppercase; }
.results-table td { padding: 11px 10px; border-bottom: 1px solid #f4f7f9; color: #4e677b; font-size: .74rem; vertical-align: middle; }
.results-table tr:last-child td { border-bottom: 0; }
.results-table td strong { display: block; color: #29445d; font-weight: 700; }
.results-table td small { display: block; color: #8a9dae; font-size: .64rem; }
.results-table .score { font-size: .84rem; }
.results-table .score.good { color: #198754; }
.results-table .score.medium { color: #b7791f; }
.results-table .score.low { color: #c0392b; }
.results-table .btn { font-size: .68rem; font-weight: 650; }

.empty-state { padding: 50px 20px; border: 1px dashed #d5e2ea; border-radius: 16px; background: #fff; text-align: center; }
.empty-state i { color: #b9cad6; font-size: 2rem; }
.empty-state h2 { margin: 10px 0 4px; color: #29445d; font-size: 1.05rem; font-weight: 750; }
.empty-state p { color: #7a8f9f; font-size: .8rem; }
.loading-state { padding: 50px 20px; text-align: center; color: #6c8294; }
.loading-state p { margin: 8px 0 0; font-size: .8rem; }

@media (max-width: 992px) {
    .stats-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .report-grid { grid-template-columns: 1fr; }
    .results-content { padding: 14px; }
}

@media (max-width: 575px) {
    .stats-grid { grid-template-columns: 1fr 1fr; }
    .results-head { align-items: flex-start; }
    .head-actions { width: 100%; }
}
</style>
