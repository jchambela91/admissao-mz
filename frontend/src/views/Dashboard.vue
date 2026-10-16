<script setup>

import { ref, computed, watch, onMounted } from "vue";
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

onMounted(loadReport);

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
                    v-for="card in [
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
                    <div class="card border-0 shadow-sm h-100">
                        <div class="card-body">
                            <div
                                class="d-flex justify-content-between align-items-center"
                            >
                                <div>
                                    <small class="text-muted">
                                        {{ card.label }}
                                    </small>

                                    <h2 class="fw-bold mt-2">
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
                        <div class="card border-0 shadow-sm h-100">
                            <div class="card-body">
                                <small class="text-muted">
                                    Tentativas no período
                                </small>
                                <h2 class="fw-bold mt-2">
                                    {{ activity.attemptsInPeriod }}
                                </h2>
                            </div>
                        </div>
                    </div>

                    <div class="col-md-6 col-xl-3">
                        <div class="card border-0 shadow-sm h-100">
                            <div class="card-body">
                                <small class="text-muted">
                                    Novos clientes no período
                                </small>
                                <h2 class="fw-bold mt-2">
                                    {{ activity.newClientsInPeriod }}
                                </h2>
                            </div>
                        </div>
                    </div>

                    <div class="col-md-6 col-xl-3">
                        <div class="card border-0 shadow-sm h-100">
                            <div class="card-body">
                                <small class="text-muted">
                                    Nota média (já corrigidas)
                                </small>
                                <h2 class="fw-bold mt-2">
                                    {{ activity.avgPercentage }}%
                                </h2>
                            </div>
                        </div>
                    </div>

                    <div class="col-md-6 col-xl-3">
                        <div class="card border-0 shadow-sm h-100">
                            <div class="card-body">
                                <small class="text-muted">
                                    Taxa de aprovação (≥50%)
                                </small>
                                <h2 class="fw-bold mt-2">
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
