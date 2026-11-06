<script setup>

import { ref, computed, watch, onMounted, onBeforeUnmount, nextTick } from "vue";
import api from "../services/api";

// =====================================================
// ESTADO
// =====================================================

const periods = [
    { key: "day", label: "Hoje" },
    { key: "week", label: "7 dias" },
    { key: "month", label: "30 dias" },
    { key: "all", label: "Tudo" }
];

const tabs = [
    { key: "overview", label: "Visão geral" },
    { key: "activity", label: "Atividade" },
    { key: "content", label: "Conteúdo" }
];

const period = ref("all");
const tab = ref("overview");

const report = ref(null);
const loading = ref(true);
const error = ref("");
const trendCanvas = ref(null);
const statusCanvas = ref(null);

// =====================================================
// CARREGAR RELATÓRIO (muda com o filtro de período)
// =====================================================

const loadReport = async () => {
    loading.value = true;
    error.value = "";

    try {
        const response = await api.get(
            "/reports/overview",
            {
                params: {
                    period: period.value
                }
            }
        );

        report.value = response.data.report || null;

    } catch (err) {
        console.error("Erro ao carregar relatórios:", err);

        error.value =
            err.response?.data?.message ||
            "Não foi possível carregar os relatórios.";

        report.value = null;

    } finally {
        loading.value = false;
    }
};

watch(period, loadReport);

const chartColors = ["#2563eb", "#10b981", "#58bfae", "#ef4444"];
const drawCanvas = (canvas, painter) => {
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(rect.width * ratio);
    canvas.height = Math.round(rect.height * ratio);
    const context = canvas.getContext("2d");
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    painter(context, rect.width, rect.height);
};

const drawTrend = () => drawCanvas(trendCanvas.value, (ctx, width, height) => {
    const points = series.value;
    const left = 36;
    const right = 14;
    const top = 18;
    const bottom = 38;
    const plotWidth = width - left - right;
    const plotHeight = height - top - bottom;
    const max = Math.max(1, ...points.map((point) => Number(point.value) || 0));
    ctx.clearRect(0, 0, width, height);
    ctx.font = "11px system-ui, sans-serif";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (let tick = 0; tick <= 4; tick += 1) {
        const value = Math.round((max * (4 - tick)) / 4);
        const y = top + (plotHeight * tick) / 4;
        ctx.strokeStyle = "#e9eef5";
        ctx.beginPath(); ctx.moveTo(left, y); ctx.lineTo(width - right, y); ctx.stroke();
        ctx.fillStyle = "#8491a5";
        ctx.fillText(String(value), left - 8, y);
    }
    if (!points.length) return;
    const coords = points.map((point, index) => ({
        x: left + (points.length === 1 ? plotWidth / 2 : (plotWidth * index) / (points.length - 1)),
        y: top + plotHeight - ((Number(point.value) || 0) / max) * plotHeight
    }));
    if (coords.length > 1) {
        const fill = ctx.createLinearGradient(0, top, 0, top + plotHeight);
        fill.addColorStop(0, "rgba(37, 99, 235, .20)");
        fill.addColorStop(1, "rgba(37, 99, 235, 0)");
        ctx.beginPath();
        ctx.moveTo(coords[0].x, top + plotHeight);
        coords.forEach((point) => ctx.lineTo(point.x, point.y));
        ctx.lineTo(coords[coords.length - 1].x, top + plotHeight);
        ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
    }
    ctx.beginPath();
    coords.forEach((point, index) => index ? ctx.lineTo(point.x, point.y) : ctx.moveTo(point.x, point.y));
    ctx.strokeStyle = chartColors[0]; ctx.lineWidth = 2.5; ctx.lineJoin = "round"; ctx.stroke();
    coords.forEach((point) => {
        ctx.beginPath(); ctx.arc(point.x, point.y, 3.5, 0, Math.PI * 2);
        ctx.fillStyle = "#fff"; ctx.fill(); ctx.strokeStyle = chartColors[0]; ctx.lineWidth = 2; ctx.stroke();
    });
    const labelStep = Math.max(1, Math.ceil(points.length / 7));
    ctx.fillStyle = "#667085"; ctx.textAlign = "center"; ctx.textBaseline = "top";
    points.forEach((point, index) => {
        if (index % labelStep === 0 || index === points.length - 1) {
            ctx.fillText(point.label, coords[index].x, top + plotHeight + 10);
        }
    });
});

const drawStatusPie = () => drawCanvas(statusCanvas.value, (ctx, width, height) => {
    const entries = statusCounts.value;
    const total = entries.reduce((sum, entry) => sum + Number(entry.value || 0), 0);
    const radius = Math.min(width * 0.32, height * 0.42);
    const cx = width / 2;
    const cy = height / 2;
    ctx.clearRect(0, 0, width, height);
    if (!total) {
        ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fillStyle = "#e9eef5"; ctx.fill();
        ctx.fillStyle = "#667085"; ctx.font = "13px system-ui, sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("Sem dados", cx, cy);
        return;
    }
    let angle = -Math.PI / 2;
    entries.forEach((entry, index) => {
        const value = Number(entry.value || 0);
        if (!value) return;
        const next = angle + (value / total) * Math.PI * 2;
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, radius, angle, next); ctx.closePath();
        ctx.fillStyle = chartColors[index % chartColors.length]; ctx.fill();
        angle = next;
    });
});

const renderCharts = () => {
    if (!loading.value && report.value && tab.value === "overview") {
        nextTick(() => { drawTrend(); drawStatusPie(); });
    }
};
watch([report, tab, loading], renderCharts, { deep: true });
const handleChartResize = () => renderCharts();

onMounted(loadReport);
onMounted(() => window.addEventListener("resize", handleChartResize));
onBeforeUnmount(() => window.removeEventListener("resize", handleChartResize));

// =====================================================
// MÉTRICAS DERIVADAS DA RESPOSTA
// =====================================================

const totals = computed(
    () => report.value?.totals || null
);

const activity = computed(
    () => report.value?.activity || null
);

const series = computed(
    () => report.value?.series || []
);

const seriesMax = computed(() =>
    Math.max(
        1,
        ...series.value.map(point => point.value)
    )
);

const barHeight = (value) =>
    `${Math.round((value / seriesMax.value) * 100)}%`;

const showSeriesLabel = (index) => {
    const length = series.value.length;

    if (length <= 10) {
        return true;
    }

    const step = Math.ceil(length / 8);

    return (
        index % step === 0 ||
        index === length - 1
    );
};

const statusLabels = {
    submitted: "Submetidas",
    in_progress: "Em curso",
    expired: "Expiradas",
    cancelled: "Canceladas"
};

const statusClasses = {
    submitted: "text-bg-success",
    in_progress: "text-bg-warning",
    expired: "text-bg-danger",
    cancelled: "text-bg-secondary"
};

const statusCounts = computed(() => {
    const byStatus =
        activity.value?.attemptsByStatus || {};

    return Object.entries(byStatus).map(
        ([key, value]) => ({
            key,
            label: statusLabels[key] || key,
            className:
                statusClasses[key] || "text-bg-light",
            value
        })
    );
});

const hasActivity = computed(() =>
    Number(activity.value?.attemptsInPeriod || 0) > 0
);

</script>

<template>
    <div>

        <!-- CABEÇALHO -->
        <div
            class="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-4"
        >
            <div>
                <h2 class="fw-bold mb-1">
                    Dashboard
                </h2>

                <p class="text-muted mb-0">
                    Relatórios dinâmicos com dados reais do
                    sistema
                </p>
            </div>

            <!-- FILTRO DE PERÍODO (só faz sentido na aba
                 Atividade, que é a única com métricas
                 temporais) -->
            <div
                v-if="tab === 'activity'"
                class="btn-group"
                role="group"
                aria-label="Período do relatório"
            >
                <button
                    v-for="option in periods"
                    :key="option.key"
                    type="button"
                    class="btn btn-sm"
                    :class="
                        period === option.key
                            ? 'btn-primary'
                            : 'btn-outline-primary'
                    "
                    @click="period = option.key"
                >
                    {{ option.label }}
                </button>
            </div>
        </div>


        <!-- ERRO -->
        <div
            v-if="error"
            class="alert alert-danger d-flex justify-content-between align-items-center"
            role="alert"
        >
            <span>
                <i class="bi bi-exclamation-triangle me-2"></i>
                {{ error }}
            </span>

            <button
                type="button"
                class="btn btn-sm btn-outline-danger"
                @click="loadReport"
            >
                Tentar de novo
            </button>
        </div>


        <!-- LOADING -->
        <div
            v-if="loading && !error"
            class="text-center py-5"
        >
            <div class="spinner-border"></div>
        </div>


        <template v-else-if="report">

            <!-- ESCOLHA DE MÉTRICAS -->
            <ul class="nav nav-pills mb-4">
                <li
                    v-for="option in tabs"
                    :key="option.key"
                    class="nav-item"
                >
                    <button
                        type="button"
                        class="nav-link"
                        :class="
                            tab === option.key
                                ? 'active'
                                : ''
                        "
                        @click="tab = option.key"
                    >
                        {{ option.label }}
                    </button>
                </li>
            </ul>


            <!-- ============================
                 VISÃO GERAL (totais)
            ============================ -->
            <div
                v-if="tab === 'overview'"
                class="row g-4"
            >
                <div
                    v-for="(card, index) in [
                        { label: 'Clientes', value: totals.clients, icon: 'bi-people' },
                        { label: 'Usuários', value: totals.users, icon: 'bi-person-gear' },
                        { label: 'Universidades', value: totals.universities, icon: 'bi-buildings' },
                        { label: 'Faculdades', value: totals.faculties, icon: 'bi-bank' },
                        { label: 'Cursos', value: totals.courses, icon: 'bi-book' },
                        { label: 'Disciplinas', value: totals.subjects, icon: 'bi-journal-text' },
                        { label: 'Tópicos', value: totals.topics, icon: 'bi-diagram-3' },
                        { label: 'Questões', value: totals.questions, icon: 'bi-list-check' },
                        { label: 'Exames', value: totals.exams, icon: 'bi-clipboard-check' },
                        { label: 'Tentativas de exame', value: totals.attempts, icon: 'bi-graph-up' }
                    ]"
                    :key="card.label"
                    class="col-md-6 col-xl-3"
                >
                    <div class="card border-0 shadow-sm h-100 metric-card" :class="`metric-tone-${index % 6}`">
                        <div class="card-body">
                            <div
                                class="d-flex justify-content-between align-items-center"
                            >
                                <div>
                                    <small class="text-muted">
                                        {{ card.label }}
                                    </small>

                                    <h2 class="fw-bold mt-2 metric-value">
                                        {{ card.value }}
                                    </h2>
                                </div>

                                <div class="fs-1 text-primary">
                                    <i :class="`bi ${card.icon}`"></i>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="col-12 col-xl-7">
                    <section class="card border-0 shadow-sm h-100 dashboard-chart-card">
                        <div class="card-body">
                            <div class="mb-3">
                                <h5 class="fw-bold mb-1">Tentativas ao longo do tempo</h5>
                                <p class="text-muted small mb-0">Evolução mensal de todas as tentativas registadas.</p>
                            </div>
                            <canvas ref="trendCanvas" class="dashboard-chart-canvas" aria-label="Gráfico de linha das tentativas mensais"></canvas>
                        </div>
                    </section>
                </div>

                <div class="col-12 col-xl-5">
                    <section class="card border-0 shadow-sm h-100 dashboard-chart-card">
                        <div class="card-body">
                            <div class="mb-3">
                                <h5 class="fw-bold mb-1">Tentativas por estado</h5>
                                <p class="text-muted small mb-0">Distribuição de todas as tentativas.</p>
                            </div>
                            <canvas ref="statusCanvas" class="dashboard-chart-canvas pie-chart-canvas" aria-label="Gráfico circular das tentativas por estado"></canvas>
                            <div class="d-flex flex-wrap justify-content-center gap-3 mt-2">
                                <span v-for="(status, index) in statusCounts" :key="status.key" class="chart-legend-item">
                                    <i :style="{ backgroundColor: chartColors[index % chartColors.length] }"></i>
                                    {{ status.label }} <strong>{{ status.value }}</strong>
                                </span>
                            </div>
                        </div>
                    </section>
                </div>
            </div>


            <!-- ============================
                 ATIVIDADE (período)
            ============================ -->
            <div v-else-if="tab === 'activity'">

                <p class="text-muted small mb-3">
                    Período activo:
                    <strong>{{ report.periodLabel }}</strong>
                </p>

                <div class="row g-4 mb-4">
                    <div class="col-md-6 col-xl-3">
                        <div class="card border-0 shadow-sm h-100 metric-card activity-metric metric-tone-0">
                            <div class="card-body">
                                <small class="text-muted">
                                    Tentativas no período
                                </small>
                                <h2 class="fw-bold mt-2 metric-value">
                                    {{ activity.attemptsInPeriod }}
                                </h2>
                            </div>
                        </div>
                    </div>

                    <div class="col-md-6 col-xl-3">
                        <div class="card border-0 shadow-sm h-100 metric-card activity-metric metric-tone-1">
                            <div class="card-body">
                                <small class="text-muted">
                                    Novos clientes no período
                                </small>
                                <h2 class="fw-bold mt-2 metric-value">
                                    {{ activity.newClientsInPeriod }}
                                </h2>
                            </div>
                        </div>
                    </div>

                    <div class="col-md-6 col-xl-3">
                        <div class="card border-0 shadow-sm h-100 metric-card activity-metric metric-tone-2">
                            <div class="card-body">
                                <small class="text-muted">
                                    Nota média (já corrigidas)
                                </small>
                                <h2 class="fw-bold mt-2 metric-value">
                                    {{ activity.avgPercentage }}%
                                </h2>
                            </div>
                        </div>
                    </div>

                    <div class="col-md-6 col-xl-3">
                        <div class="card border-0 shadow-sm h-100 metric-card activity-metric metric-tone-3">
                            <div class="card-body">
                                <small class="text-muted">
                                    Taxa de aprovação (≥50%)
                                </small>
                                <h2 class="fw-bold mt-2 metric-value">
                                    {{ activity.approvalRate }}%
                                </h2>

                                <small class="text-muted">
                                    {{ activity.approved }} de
                                    {{ activity.graded }}
                                </small>
                            </div>
                        </div>
                    </div>
                </div>


                <!-- POR ESTADO -->
                <div class="card border-0 shadow-sm mb-4">
                    <div class="card-body">
                        <h6 class="fw-bold mb-3">
                            Tentativas por estado
                        </h6>

                        <div class="d-flex flex-wrap gap-2">
                            <span
                                v-for="status in statusCounts"
                                :key="status.key"
                                class="badge"
                                :class="status.className"
                            >
                                {{ status.label }}:
                                {{ status.value }}
                            </span>
                        </div>
                    </div>
                </div>


                <!-- SÉRIE TEMPORAL -->
                <div class="card border-0 shadow-sm">
                    <div class="card-body">
                        <h6 class="fw-bold mb-3">
                            Tentativas por
                            {{ report.period === 'all' ? 'mês' : 'dia' }}
                        </h6>

                        <div
                            v-if="hasActivity"
                            class="d-flex align-items-end gap-1"
                            style="height: 140px"
                        >
                            <div
                                v-for="(point, index) in series"
                                :key="point.label"
                                class="flex-grow-1 text-center h-100 d-flex flex-column justify-content-end"
                                :title="`${point.label}: ${point.value}`"
                            >
                                <small
                                    class="text-muted d-block"
                                    style="font-size: 0.65rem"
                                >
                                    {{ point.value || "" }}
                                </small>

                                <div
                                    class="bg-primary rounded-top"
                                    :style="{
                                        height: barHeight(point.value),
                                        minHeight: point.value ? '4px' : '0'
                                    }"
                                ></div>

                                <small
                                    v-if="showSeriesLabel(index)"
                                    class="text-muted d-block mt-1"
                                    style="font-size: 0.6rem"
                                >
                                    {{ point.label }}
                                </small>
                            </div>
                        </div>

                        <p
                            v-else
                            class="text-muted fst-italic mb-0"
                        >
                            Sem tentativas registadas neste
                            período.
                        </p>
                    </div>
                </div>
            </div>


            <!-- ============================
                 CONTEÚDO (estrutura académica)
            ============================ -->
            <div v-else-if="tab === 'content'">
                <div class="card border-0 shadow-sm">
                    <div class="card-body">
                        <h6 class="fw-bold mb-3">
                            Estrutura académica
                        </h6>

                        <table class="table table-borderless align-middle mb-0">
                            <tbody>
                                <tr
                                    v-for="row in [
                                        { label: 'Universidades', value: totals.universities },
                                        { label: 'Faculdades', value: totals.faculties },
                                        { label: 'Cursos', value: totals.courses },
                                        { label: 'Disciplinas', value: totals.subjects },
                                        { label: 'Tópicos', value: totals.topics },
                                        { label: 'Questões', value: totals.questions },
                                        { label: 'Exames', value: totals.exams },
                                        { label: 'Tentativas de exame', value: totals.attempts }
                                    ]"
                                    :key="row.label"
                                >
                                    <td class="text-muted">
                                        {{ row.label }}
                                    </td>

                                    <td class="text-end fw-bold">
                                        {{ row.value }}
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

        </template>

    </div>
</template>

<style scoped>
.metric-card { overflow: hidden; border-radius: 16px; box-shadow: 0 7px 22px rgba(20, 38, 75, .08) !important; transition: transform .18s ease, box-shadow .18s ease; }
.metric-card:hover { transform: translateY(-3px); box-shadow: 0 14px 28px rgba(20, 38, 75, .13) !important; }
.metric-card .card-body { padding: 19px 21px; }
.metric-card small { color: #516079 !important; font-size: .77rem; font-weight: 600; }
.metric-value { margin-top: 7px !important; color: #172b4d; font-size: 1.5rem; line-height: 1.1; letter-spacing: -.03em; }
.metric-tone-0 { background: linear-gradient(135deg, #eef5ff, #fff); border-top: 3px solid #3478f6 !important; }
.metric-tone-1 { background: linear-gradient(135deg, #eafaf4, #fff); border-top: 3px solid #13a675 !important; }
.metric-tone-2 { background: linear-gradient(135deg, #e7f7f4, #fff); border-top: 3px solid #58bfae !important; }
.metric-tone-3 { background: linear-gradient(135deg, #edf5f9, #fff); border-top: 3px solid #2d607e !important; }
.metric-tone-4 { background: linear-gradient(135deg, #fff0f1, #fff); border-top: 3px solid #f04438 !important; }
.metric-tone-5 { background: linear-gradient(135deg, #e7f7f4, #fff); border-top: 3px solid #58bfae !important; }
.metric-card .fs-1 { display: grid; width: 44px; height: 44px; place-items: center; border-radius: 13px; background: #ffffffb8; font-size: 1.25rem !important; }
.dashboard-chart-card { border-radius: 16px; }
.dashboard-chart-card .card-body { padding: 22px; }
.dashboard-chart-card h5 { color: #172b4d; font-size: 1rem; }
.dashboard-chart-canvas { display: block; width: 100%; height: 260px; }
.pie-chart-canvas { height: 220px; }
.chart-legend-item { display: inline-flex; align-items: center; gap: 6px; color: #667085; font-size: .78rem; }
.chart-legend-item i { width: 9px; height: 9px; border-radius: 50%; }
.chart-legend-item strong { color: #344054; }
.activity-metric .card-body { padding: 16px 18px; }
.activity-metric .metric-value { font-size: 1.35rem; }
.nav-pills .nav-link { border-radius: 10px; color: #475467; font-weight: 600; }
.nav-pills .nav-link.active { color: #fff; background: linear-gradient(120deg, #3b7898, #234d68); box-shadow: 0 5px 14px #3b789833; }
</style>
