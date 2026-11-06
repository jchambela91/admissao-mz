<script setup>
import { ref, computed, onMounted } from "vue";
import { useRoute, useRouter } from "vue-router";
import api from "../../services/api.js";

// =====================================================
// ESTADO
// =====================================================

const route = useRoute();
const router = useRouter();

const attemptId = route.params.attemptId;
const automatic = route.query.automatic === "1";

const attempt = ref(null);
const loading = ref(true);
const error = ref("");
const retrying = ref(false);
const inProgress = ref(false);

// =====================================================
// CARREGAR RESULTADO
// =====================================================

const loadResult = async () => {
    loading.value = true;
    error.value = "";

    try {
        const response = await api.get(
            `/student-answers/${attemptId}/result`
        );

        attempt.value = response.data.result || null;
    } catch (err) {
        console.error("Erro ao carregar resultado:", err);

        error.value =
            err.response?.data?.message ||
            "Não foi possível carregar o resultado.";

        // Tentativa ainda em curso: o backend devolve 400
        // — oferecemos continuar o exame em vez de repetir.
        inProgress.value =
            error.value.includes("ainda não foi submetido");
    } finally {
        loading.value = false;
    }
};

// =====================================================
// RESUMO
// =====================================================

const exam = computed(() => attempt.value?.exam || null);

const stats = computed(() => {
    const a = attempt.value;

    if (!a) return null;

    const totalMarks = Number(a.total_marks || 0);
    const score = Number(a.score || 0);
    const percentage = Number(a.percentage || 0);

    return {
        total_questions: Number(a.total_questions || 0),
        answered: Number(a.answered_questions || 0),
        correct: Number(a.correct_answers || 0),
        wrong: Number(a.wrong_answers || 0),
        unanswered: Number(a.unanswered_questions || 0),
        score,
        total_marks: totalMarks,
        percentage
    };
});

const statusLabel = (status) => {
    const labels = {
        in_progress: "Em curso",
        submitted: "Submetido",
        expired: "Tempo esgotado",
        cancelled: "Cancelado"
    };

    return labels[status] || status || "—";
};

const statusClass = (status) => {
    const classes = {
        in_progress: "text-bg-warning",
        submitted: "text-bg-success",
        expired: "text-bg-danger",
        cancelled: "text-bg-secondary"
    };

    return classes[status] || "text-bg-secondary";
};

const formatDate = (date) => {
    if (!date) return "—";

    return new Date(date).toLocaleString("pt-MZ", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    });
};

const duration = computed(() => {
    const a = attempt.value;

    if (!a?.started_at || !a?.submitted_at) return "—";

    const ms =
        new Date(a.submitted_at) - new Date(a.started_at);

    if (ms <= 0) return "—";

    const minutes = Math.floor(ms / 60000);
    const seconds = Math.floor((ms % 60000) / 1000);

    return `${minutes}m ${String(seconds).padStart(2, "0")}s`;
});

const passed = computed(() =>
    stats.value ? stats.value.percentage >= 50 : false
);

// =====================================================
// REVISÃO POR QUESTÃO
// O backend devolve a lista COMPLETA em
// result.questions (com gabarito em options). Para
// compatibilidade, derivamos da lista de respostas
// caso a lista completa não exista.
// =====================================================

const reviewQuestions = computed(() => {
    const attemptData = attempt.value;

    if (!attemptData) return [];

    if (
        Array.isArray(attemptData.questions) &&
        attemptData.questions.length > 0
    ) {
        return attemptData.questions;
    }

    return (attemptData.answers || []).map((a) => ({
        id: a.id,
        question_number:
            a.examQuestion?.question_number,
        marks: a.marks_awarded,
        passage:
            a.examQuestion?.passage || null,
        statement:
            a.examQuestion?.question?.statement || "",
        explanation:
            a.examQuestion?.question?.explanation || null,
        options:
            a.examQuestion?.question?.options || [],
        selected_option_id: a.selected_option_id,
        status: a.is_correct
            ? "correct"
            : a.selected_option_id
              ? "wrong"
              : "unanswered"
    }));
});

const optionsFor = (question) =>
    question.options || [];

// Texto de apoio (compreensão de texto): um parágrafo por
// bloco separado por linha em branco.
const passageParagraphs = (passage) =>
    (passage || "")
        .split(/\n\s*\n/)
        .map((paragraph) => paragraph.trim())
        .filter(Boolean);

// =====================================================
// FILTRO: MOSTRAR TODAS OU SÓ AS FALHADAS
// =====================================================

const showAll = ref(false);

const failedQuestions = computed(() =>
    reviewQuestions.value.filter(
        (q) => q.status === "wrong"
    )
);

const unansweredCount = computed(() =>
    reviewQuestions.value.filter(
        (q) => q.status === "unanswered"
    ).length
);

const visibleQuestions = computed(() =>
    showAll.value
        ? reviewQuestions.value
        : failedQuestions.value
);

const failedNumbers = computed(() =>
    failedQuestions.value
        .map((q) => q.question_number)
        .filter((n) => n !== null && n !== undefined)
);

const correctNumbers = computed(() =>
    reviewQuestions.value
        .filter((question) => question.status === "correct")
        .map((question) => question.question_number)
        .filter((number) => number !== null && number !== undefined)
);

const scrollToQuestion = (number) => {
    const el = document.getElementById(
        `review-${number}`
    );

    if (el) {
        el.scrollIntoView({
            behavior: "smooth",
            block: "center"
        });
    }
};

// =====================================================
// PERGUNTAR À IA SOBRE A QUESTÃO
// O aluno escreve a dúvida na caixa; o backend envia
// o enunciado, as alternativas e a resposta escolhida
// como contexto e devolve a resposta da IA.
// =====================================================

const aiStates = ref({});
const aiThreads = ref({});
const aiDrafts = ref({});

const aiStateFor = (questionId) =>
    aiStates.value[questionId] || {
        loading: false,
        error: ""
    };

const setAiState = (questionId, state) => {
    aiStates.value = {
        ...aiStates.value,
        [questionId]: state
    };
};

const threadFor = (questionId) =>
    aiThreads.value[questionId] || [];

const draftFor = (questionId) =>
    aiDrafts.value[questionId] || "";

const setDraft = (questionId, value) => {
    aiDrafts.value = {
        ...aiDrafts.value,
        [questionId]: value
    };
};

const explanationFor = (question) =>
    (question?.explanation || "").trim();

const aiErrorMessage = (err) => {
    const code = err.response?.data?.code;

    if (code === "AI_NOT_CONFIGURED") {
        return (
            "O assistente de IA ainda não está disponível " +
            "neste momento. Tente novamente mais tarde."
        );
    }

    if (code === "AI_PROVIDER_ERROR") {
        return (
            "A IA não conseguiu responder agora. " +
            "Tente novamente dentro de instantes."
        );
    }

    if (err.response?.status === 429) {
        return (
            "Fez demasiadas perguntas seguidas. " +
            "Aguarde um minuto e tente novamente."
        );
    }

    return (
        err.response?.data?.message ||
        "Não foi possível obter a resposta da IA."
    );
};

const askAI = async (question) => {
    const questionId = question?.id;

    if (!questionId) return;

    if (aiStateFor(questionId).loading) return;

    const message = draftFor(questionId).trim();

    if (!message) return;

    // Mantém o fio da conversa para perguntas de
    // seguimento (ex.: "e porque não a B?").
    const history = threadFor(questionId)
        .slice(-6)
        .map((item) => ({
            role: item.role,
            content: item.content
        }));

    setAiState(questionId, {
        loading: true,
        error: ""
    });

    try {
        const response = await api.post(
            `/student-answers/${attemptId}/question/${questionId}/ask`,
            { message, history }
        );

        const answer = (response.data.answer || "").trim();

        if (!answer) {
            throw new Error(
                "A IA não devolveu nenhuma resposta."
            );
        }

        aiThreads.value = {
            ...aiThreads.value,
            [questionId]: [
                ...threadFor(questionId),
                { role: "user", content: message },
                { role: "assistant", content: answer }
            ]
        };

        setDraft(questionId, "");

        setAiState(questionId, {
            loading: false,
            error: ""
        });

    } catch (err) {
        console.error("Erro ao perguntar à IA:", err);

        setAiState(questionId, {
            loading: false,
            error: aiErrorMessage(err)
        });
    }
};

// =====================================================
// NAVEGAÇÃO
// =====================================================

const goExams = () => {
    router.push({ name: "ClientExams" });
};

const openRunner = () => {
    router.replace({
        name: "ClientExamRunner",
        params: { attemptId }
    });
};

const retryExam = async () => {
    if (!exam.value?.id || retrying.value) return;

    retrying.value = true;
    error.value = "";

    try {
        const response = await api.post(
            `/exam-attempts/exam/${exam.value.id}/start`
        );

        const newAttempt =
            response.data.attempt ||
            response.data.data ||
            response.data;

        if (!newAttempt?.id) {
            throw new Error(
                "A API não devolveu o ID da tentativa."
            );
        }

        router.replace({
            name: "ClientExamRunner",
            params: { attemptId: newAttempt.id }
        });
    } catch (err) {
        console.error("Erro ao repetir exame:", err);

        error.value =
            err.response?.data?.message ||
            "Não foi possível repetir o exame.";
    } finally {
        retrying.value = false;
    }
};

onMounted(loadResult);
</script>

<template>
    <div class="container py-4 client-result-page">
        <!-- HEADER -->
        <div class="d-flex justify-content-between align-items-start flex-wrap gap-3 mb-4">
            <div>
                <span class="badge text-bg-primary mb-2">
                    <i class="bi bi-clipboard2-check me-1"></i>
                    Resultado
                </span>

                <h2 class="fw-bold mb-1">
                    {{ exam?.title || "Exame" }}
                </h2>

                <p class="text-muted mb-0">
                    <template v-if="exam">
                        {{ exam.year }}
                        <template v-if="exam.exam_type">
                            · {{ exam.exam_type }}
                        </template>
                    </template>

                    <template v-if="attempt?.status">
                        ·
                        <span
                            class="badge ms-1"
                            :class="statusClass(attempt.status)"
                        >
                            {{ statusLabel(attempt.status) }}
                        </span>
                    </template>
                </p>
            </div>

            <button
                type="button"
                class="btn btn-outline-secondary"
                @click="goExams"
            >
                <i class="bi bi-arrow-left me-2"></i>
                Voltar aos exames
            </button>
        </div>

        <!-- AVISO SUBMISSÃO AUTOMÁTICA -->
        <div
            v-if="automatic"
            class="alert alert-warning"
        >
            <i class="bi bi-clock-history me-2"></i>
            O tempo esgotou e o exame foi submetido
            automaticamente.
        </div>

        <!-- ERRO -->
        <div v-if="error && !loading" class="alert alert-danger">
            <i class="bi bi-exclamation-triangle me-2"></i>
            {{ error }}

            <button
                v-if="inProgress"
                type="button"
                class="btn btn-sm btn-outline-light ms-3"
                @click="openRunner"
            >
                Continuar exame
            </button>

            <button
                v-else-if="attempt === null"
                type="button"
                class="btn btn-sm btn-outline-light ms-3"
                @click="loadResult"
            >
                Tentar novamente
            </button>
        </div>

        <!-- LOADING -->
        <div v-if="loading" class="text-center py-5">
            <div class="spinner-border text-primary"></div>
            <p class="text-muted mt-3 mb-0">
                A calcular o resultado...
            </p>
        </div>

        <template v-else-if="attempt">
            <!-- RESUMO -->
            <section class="row g-4 mb-5">
                <!-- PONTUAÇÃO -->
                <div class="col-lg-4">
                    <div class="card border-0 shadow-sm h-100">
                        <div class="card-body text-center py-4">
                            <div
                                class="display-4 fw-bold"
                                :class="
                                    passed
                                        ? 'text-success'
                                        : 'text-danger'
                                "
                            >
                                {{ stats?.percentage ?? 0 }}%
                            </div>

                            <div class="text-muted mb-3">
                                {{ stats?.score ?? 0 }}
                                /
                                {{ stats?.total_marks ?? 0 }}
                                valores
                            </div>

                            <div
                                class="progress"
                                style="height: 10px"
                            >
                                <div
                                    class="progress-bar"
                                    :class="
                                        passed
                                            ? 'bg-success'
                                            : 'bg-danger'
                                    "
                                    :style="{
                                        width:
                                            Math.min(
                                                stats?.percentage || 0,
                                                100
                                            ) + '%'
                                    }"
                                ></div>
                            </div>

                            <div class="mt-3">
                                <span
                                    class="badge"
                                    :class="
                                        passed
                                            ? 'text-bg-success'
                                            : 'text-bg-danger'
                                    "
                                >
                                    <i
                                        :class="
                                            passed
                                                ? 'bi bi-trophy me-1'
                                                : 'bi bi-emoji-frown me-1'
                                        "
                                    ></i>
                                    {{ passed ? "Aprovado" : "Reprovado" }}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- ESTATÍSTICAS -->
                <div class="col-lg-8">
                    <div class="card border-0 shadow-sm h-100">
                        <div class="card-body">
                            <div class="row g-3 text-center">
                                <div class="col-6 col-md-3">
                                    <div class="stat-value fw-bold text-success">
                                        {{ stats?.correct ?? 0 }}
                                    </div>
                                    <div class="text-muted small">
                                        Corretas
                                    </div>
                                </div>

                                <div class="col-6 col-md-3">
                                    <div class="stat-value fw-bold text-danger">
                                        {{ stats?.wrong ?? 0 }}
                                    </div>
                                    <div class="text-muted small">
                                        Erradas
                                    </div>
                                </div>

                                <div class="col-6 col-md-3">
                                    <div class="stat-value fw-bold text-warning">
                                        {{ stats?.unanswered ?? 0 }}
                                    </div>
                                    <div class="text-muted small">
                                        Por responder
                                    </div>
                                </div>

                                <div class="col-6 col-md-3">
                                    <div class="stat-value fw-bold">
                                        {{ stats?.answered ?? 0 }}/{{
                                            stats?.total_questions ?? 0
                                        }}
                                    </div>
                                    <div class="text-muted small">
                                        Respondidas
                                    </div>
                                </div>
                            </div>

                            <hr />

                            <div
                                class="d-flex flex-wrap gap-3 text-muted small"
                            >
                                <span>
                                    <i
                                        class="bi bi-calendar-event me-1"
                                    ></i>
                                    Início:
                                    {{ formatDate(attempt.started_at) }}
                                </span>

                                <span>
                                    <i
                                        class="bi bi-check2-circle me-1"
                                    ></i>
                                    Submissão:
                                    {{ formatDate(attempt.submitted_at) }}
                                </span>

                                <span class="duration-highlight">
                                    <i class="bi bi-stopwatch me-1"></i>
                                    Duração: {{ duration }}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            <!-- REVISÃO -->
            <section class="mb-4">
                <div
                    class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3"
                >
                    <h5 class="fw-bold mb-0">
                        <i class="bi bi-list-check me-2"></i>
                        Revisão das questões
                    </h5>

                    <button
                        type="button"
                        class="btn btn-sm"
                        :class="
                            showAll
                                ? 'btn-outline-primary'
                                : 'btn-primary'
                        "
                        @click="showAll = !showAll"
                    >
                        <i
                            class="bi me-1"
                            :class="
                                showAll
                                    ? 'bi-eye-slash'
                                    : 'bi-eye'
                            "
                        ></i>
                        {{
                            showAll
                                ? 'Mostrar só as que falhou'
                                : 'Mostrar todas as respostas'
                        }}
                    </button>
                </div>

                <!-- RESPOSTAS CERTAS -->
                <div v-if="correctNumbers.length > 0" class="card border-0 shadow-sm mb-3">
                    <div class="card-body py-3">
                        <div class="d-flex flex-wrap align-items-center gap-2">
                            <span class="badge text-bg-success me-1">
                                <i class="bi bi-check-circle me-1"></i>Acertou:
                            </span>
                            <button
                                v-for="number in correctNumbers"
                                :key="number"
                                type="button"
                                class="btn btn-sm btn-outline-success rounded-pill px-2"
                                :title="'Ver questão ' + number"
                                @click="scrollToQuestion(number)"
                            >{{ number }}</button>
                        </div>
                    </div>
                </div>

                <!-- FALHADAS -->
                <div
                    v-if="failedNumbers.length > 0"
                    class="card border-0 shadow-sm mb-3"
                >
                    <div class="card-body py-3">
                        <div
                            class="d-flex flex-wrap align-items-center gap-2"
                        >
                            <span
                                class="badge text-bg-danger me-1"
                            >
                                <i
                                    class="bi bi-x-octagon me-1"
                                ></i>
                                Falhou:
                            </span>

                            <button
                                v-for="number in failedNumbers"
                                :key="number"
                                type="button"
                                class="btn btn-sm btn-outline-danger rounded-pill px-2"
                                :title="
                                    'Ver questão ' + number
                                "
                                @click="scrollToQuestion(number)"
                            >
                                {{ number }}
                            </button>
                        </div>
                    </div>
                </div>

                <div
                    v-else-if="reviewQuestions.length > 0 && unansweredCount === 0"
                    class="alert alert-success d-flex align-items-center gap-2 mb-3"
                >
                    <i class="bi bi-check-circle-fill fs-5"></i>
                    <span>
                        <strong>Excelente!</strong>
                        Acertou todas as questões do exame.
                    </span>
                </div>

                <div
                    v-if="reviewQuestions.length === 0"
                    class="text-muted"
                >
                    Não há questões para mostrar nesta tentativa.
                </div>

                <div
                    v-else-if="visibleQuestions.length === 0"
                    class="text-muted"
                >
                    Nenhuma questão para mostrar neste filtro.
                </div>

                <div
                    v-for="question in visibleQuestions"
                    :id="`review-${question.question_number}`"
                    :key="question.id"
                    class="card border-0 shadow-sm mb-3"
                    :class="{
                        'review-wrong': question.status === 'wrong',
                        'review-unanswered':
                            question.status === 'unanswered'
                    }"
                >
                    <div
                        class="card-header bg-white d-flex justify-content-between align-items-center py-3"
                    >
                        <strong>
                            Questão nº
                            {{ question.question_number ?? "?" }}
                        </strong>

                        <span
                            class="badge"
                            :class="
                                question.status === 'correct'
                                    ? 'text-bg-success'
                                    : question.status === 'wrong'
                                      ? 'text-bg-danger'
                                      : 'text-bg-warning'
                            "
                        >
                            <template v-if="question.status === 'correct'">
                                <i
                                    class="bi bi-check-circle me-1"
                                ></i>
                                Correta
                                (+{{
                                    Number(question.marks || 0)
                                }})
                            </template>

                            <template
                                v-else-if="question.status === 'wrong'"
                            >
                                <i class="bi bi-x-circle me-1"></i>
                                Errada
                            </template>

                            <template v-else>
                                <i class="bi bi-dash-circle me-1"></i>
                                Não respondida
                            </template>
                        </span>
                    </div>

                    <div class="card-body">
                        <details
                            v-if="question.passage"
                            class="review-passage mb-3"
                        >
                            <summary>
                                <i class="bi bi-file-text me-2"></i>Texto de apoio
                            </summary>

                            <div class="review-passage-body">
                                <p
                                    v-for="(paragraph, index) in passageParagraphs(
                                        question.passage
                                    )"
                                    :key="index"
                                >
                                    {{ paragraph }}
                                </p>
                            </div>
                        </details>

                        <p class="fw-semibold">
                            {{ question.statement || "—" }}
                        </p>

                        <div class="d-flex flex-column gap-2">
                            <div
                                v-for="option in optionsFor(question)"
                                :key="option.id"
                                class="border rounded p-2 d-flex align-items-center gap-2"
                                :class="{
                                    'border-success bg-success-subtle':
                                        option.is_correct,
                                    'border-danger bg-danger-subtle':
                                        option.id ===
                                            question.selected_option_id &&
                                        !option.is_correct
                                }"
                            >
                                <span
                                    class="badge text-bg-light border flex-shrink-0"
                                >
                                    {{ option.option_letter }}
                                </span>

                                <span class="flex-grow-1">
                                    {{ option.option_text }}
                                </span>

                                <span
                                    v-if="option.is_correct"
                                    class="badge text-bg-success flex-shrink-0"
                                >
                                    Resposta certa
                                </span>

                                <span
                                    v-else-if="
                                        option.id ===
                                        question.selected_option_id
                                    "
                                    class="badge text-bg-danger flex-shrink-0"
                                >
                                    A sua resposta
                                </span>
                            </div>
                        </div>

                        <!-- PERGUNTAR À IA SOBRE A QUESTÃO -->
                        <div class="mt-3 pt-3 border-top">
                            <div
                                class="d-flex flex-wrap align-items-center gap-2 mb-2"
                            >
                               
                            </div>

                            <div
                                v-if="explanationFor(question)"
                                class="ai-explanation mb-2"
                            >
                                {{ explanationFor(question) }}
                            </div>

                            <div
                                v-if="threadFor(question.id).length"
                                class="ai-thread mb-2"
                            >
                                <div
                                    v-for="(
                                        item, index
                                    ) in threadFor(question.id)"
                                    :key="index"
                                    class="ai-turn"
                                    :class="
                                        item.role === 'user'
                                            ? 'ai-turn-user'
                                            : 'ai-turn-ai'
                                    "
                                >
                                    <div class="ai-turn-label">
                                        {{
                                            item.role === 'user'
                                                ? 'Você'
                                                : 'IA'
                                        }}
                                    </div>
                                    <div class="ai-turn-text">
                                        {{ item.content }}
                                    </div>
                                </div>
                            </div>

                            <div
                                v-if="aiStateFor(question.id).loading"
                                class="d-flex align-items-center gap-2 text-muted small mb-2"
                            >
                                <span
                                    class="spinner-border spinner-border-sm"
                                    role="status"
                                ></span>
                                A IA está a responder...
                            </div>

                            <div
                                v-if="aiStateFor(question.id).error"
                                class="alert alert-warning py-2 px-3 small mb-2 d-flex gap-2 align-items-start"
                            >
                                <i
                                    class="bi bi-exclamation-triangle mt-1"
                                ></i>
                                <span>
                                    {{ aiStateFor(question.id).error }}
                                </span>
                            </div>

                            <form
                                class="d-flex flex-column flex-sm-row gap-2"
                                @submit.prevent="askAI(question)"
                            >
                                <input
                                    :value="draftFor(question.id)"
                                    type="text"
                                    class="form-control form-control-sm"
                                    maxlength="500"
                                    :disabled="
                                        aiStateFor(question.id).loading
                                    "
                                    placeholder="Escreva a sua dúvida sobre esta questão..."
                                    @input="
                                        setDraft(
                                            question.id,
                                            $event.target.value
                                        )
                                    "
                                />

                                <button
                                    type="submit"
                                    class="btn btn-sm btn-primary flex-shrink-0"
                                    :disabled="
                                        aiStateFor(question.id)
                                            .loading ||
                                        !draftFor(question.id).trim()
                                    "
                                >
                                    <span
                                        v-if="
                                            aiStateFor(question.id)
                                                .loading
                                        "
                                        class="spinner-border spinner-border-sm me-1"
                                    ></span>
                                    <i
                                        v-else
                                        class="bi bi-send me-1"
                                    ></i>
                                    Perguntar
                                </button>
                            </form>

                            <p class="small text-muted mt-2 mb-0">
                                Ex.: «Porque é que a minha resposta
                                está errada?»
                            </p>
                        </div>
                    </div>
                </div>
            </section>

            <!-- AÇÕES -->
            <div class="d-flex gap-2 flex-wrap mb-4">
                <button
                    type="button"
                    class="btn btn-outline-secondary"
                    @click="goExams"
                >
                    <i class="bi bi-journal-text me-2"></i>
                    Voltar aos exames
                </button>

                <button
                    type="button"
                    class="btn btn-primary"
                    :disabled="retrying"
                    @click="retryExam"
                >
                    <span
                        v-if="retrying"
                        class="spinner-border spinner-border-sm me-2"
                    ></span>
                    <i v-else class="bi bi-arrow-repeat me-2"></i>
                    Repetir exame
                </button>
            </div>
        </template>
    </div>
</template>

<style scoped>
.stat-value {
    font-size: 1.6rem;
}

.review-wrong {
    border-left: 4px solid #dc3545 !important;
}

.review-unanswered {
    border-left: 4px solid #ffc107 !important;
}

.duration-highlight { display: inline-flex; align-items: center; border-radius: 999px; padding: 5px 10px; background: #eaf4f8; color: #234d68; font-weight: 700; }

.ai-explanation {
    border: 1px solid #dbe7ef;
    border-left: 4px solid #2d607e;
    border-radius: 10px;
    background: #f4f9fc;
    color: #234d68;
    padding: 12px 14px;
    line-height: 1.6;
    white-space: pre-line;
}

.ai-thread {
    display: flex;
    flex-direction: column;
    gap: 8px;
}

.ai-turn {
    border-radius: 10px;
    padding: 10px 12px;
    line-height: 1.6;
    white-space: pre-line;
}

.ai-turn-user {
    background: #2d607e;
    color: #ffffff;
    margin-left: 32px;
}

.ai-turn-ai {
    background: #f4f9fc;
    border: 1px solid #dbe7ef;
    color: #234d68;
    margin-right: 32px;
}

.ai-turn-label {
    font-size: 0.7rem;
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    opacity: 0.7;
    margin-bottom: 2px;
}

/* ===================================================== */
/* TEXTO DE APOIO (compreensão de texto)                 */
/* ===================================================== */

.review-passage {
    border: 1px solid #dbe7ef;
    border-left: 3px solid #0d6efd;
    border-radius: 10px;
    background: #f8fbfe;
}

.review-passage > summary {
    padding: 9px 12px;
    color: #173653;
    font-size: 0.8rem;
    font-weight: 700;
    cursor: pointer;
    list-style: none;
}

.review-passage > summary::-webkit-details-marker { display: none; }

.review-passage[open] > summary { border-bottom: 1px solid #e3edf4; }

.review-passage-body {
    max-height: 42vh;
    padding: 10px 12px;
    overflow-y: auto;
    color: #33475a;
    font-size: 0.85rem;
    line-height: 1.6;
}

.review-passage-body p { margin-bottom: 9px; }

.review-passage-body p:last-child { margin-bottom: 0; }
</style>
