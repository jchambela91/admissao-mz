<script setup>
import { ref, computed, onMounted } from "vue";
import { useRoute, useRouter } from "vue-router";
import api from "../services/api.js";

// =====================================================
// ESTADO
// =====================================================

const route = useRoute();
const router = useRouter();

const examId = route.params.examId;

const exam = ref(null);
const questions = ref([]);
const topics = ref([]);

const loading = ref(true);
const savingId = ref(null);       // id da questão em curso
const error = ref("");
const success = ref("");

// =====================================================
// CARREGAR
// =====================================================

const loadAll = async () => {
    loading.value = true;
    error.value = "";

    try {
        const [examRes, questionsRes] = await Promise.all([
            api.get(`/exams/${examId}`),
            api.get(`/extraction/exams/${examId}/questions`)
        ]);

        exam.value = examRes.data.exam || null;
        questions.value = questionsRes.data.questions || [];

        const subjectId =
            exam.value?.subject_id || exam.value?.subject?.id;

        if (subjectId) {

            const topicsRes = await api.get(
                `/topics/subject/${subjectId}`
            );

            topics.value =
                topicsRes.data.topics || topicsRes.data || [];
        }
    } catch (err) {
        console.error("Erro ao carregar extração:", err);
        error.value =
            err.response?.data?.message ||
            "Não foi possível carregar as questões extraídas.";
    } finally {
        loading.value = false;
    }
};

// =====================================================
// CONTADORES
// =====================================================

const counts = computed(() => {
    const result = { pending: 0, approved: 0, rejected: 0 };

    for (const question of questions.value) {
        if (result[question.status] !== undefined) {
            result[question.status] += 1;
        }
    }

    return result;
});

const statusLabel = (status) => {
    const labels = {
        pending: "Pendente",
        approved: "Aprovada",
        rejected: "Rejeitada"
    };
    return labels[status] || status;
};

const statusClass = (status) => {
    const classes = {
        pending: "text-bg-warning",
        approved: "text-bg-success",
        rejected: "text-bg-danger"
    };
    return classes[status] || "text-bg-secondary";
};

// =====================================================
// EDIÇÃO
// ======================================================

const payloadFor = (question) => ({
    statement: question.statement,
    topic_id: question.topic_id ? Number(question.topic_id) : null,
    options: (question.options || []).map(option => ({
        option_letter: option.option_letter,
        option_text: option.option_text,
        is_correct: option.is_correct === true
    }))
});

const correctCount = (question) =>
    (question.options || []).filter(option => option.is_correct === true)
        .length;

const markCorrect = (question, option) => {
    for (const item of question.options) {
        item.is_correct = item === option;
    }
};

const saveQuestion = async (question) => {
    error.value = "";
    success.value = "";
    savingId.value = question.id;

    try {
        await api.put(
            `/extraction/questions/${question.id}`,
            payloadFor(question)
        );

        success.value = `Questão nº ${question.question_number} guardada.`;
        return true;
    } catch (err) {
        error.value =
            err.response?.data?.message ||
            "Não foi possível guardar a questão.";
        return false;
    } finally {
        savingId.value = null;
    }
};

const approveQuestion = async (question) => {
    error.value = "";
    success.value = "";

    // Garante que o servidor tem as alterações
    // antes de aprovar (tópico + alternativa correta).
    const saved = await saveQuestion(question);

    if (!saved) return;

    savingId.value = question.id;

    try {
        const response = await api.post(
            `/extraction/questions/${question.id}/approve`
        );

        success.value =
            response.data.message || "Questão aprovada.";
    } catch (err) {
        error.value =
            err.response?.data?.message ||
            "Não foi possível aprovar a questão.";
    } finally {
        savingId.value = null;
        await loadAll();
    }
};

const rejectQuestion = async (question) => {
    error.value = "";
    success.value = "";
    savingId.value = question.id;

    try {
        const response = await api.post(
            `/extraction/questions/${question.id}/reject`
        );

        success.value =
            response.data.message || "Questão rejeitada.";
    } catch (err) {
        error.value =
            err.response?.data?.message ||
            "Não foi possível rejeitar a questão.";
    } finally {
        savingId.value = null;
        await loadAll();
    }
};

// =====================================================
// NAVEGAÇÃO
// =====================================================

const goBack = () => {
    router.push({ name: "uploadPdf" });
};

onMounted(loadAll);
</script>

<template>
    <div>
        <!-- HEADER -->
        <div class="d-flex justify-content-between align-items-center mb-4">
            <div>
                <h2 class="fw-bold mb-1">Revisão das questões extraídas</h2>

                <p class="text-muted mb-0">
                    <template v-if="exam">
                        {{ exam.title }} ({{ exam.year }})
                        <template v-if="exam.subject">
                            · {{ exam.subject.name }}
                        </template>
                    </template>
                    <template v-else>Exame #{{ examId }}</template>
                </p>
            </div>

            <button
                type="button"
                class="btn btn-outline-secondary"
                @click="goBack"
            >
                <i class="bi bi-arrow-left me-2"></i>
                Documentos do exame
            </button>
        </div>

        <!-- ALERTS -->
        <div
            v-if="success"
            class="alert alert-success alert-dismissible fade show"
        >
            <i class="bi bi-check-circle me-2"></i>
            {{ success }}
            <button type="button" class="btn-close" @click="success = ''"></button>
        </div>

        <div v-if="error" class="alert alert-danger">
            <i class="bi bi-exclamation-triangle me-2"></i>
            {{ error }}
            <button type="button" class="btn-close" @click="error = ''"></button>
        </div>

        <!-- RESUMO -->
        <div class="d-flex gap-2 mb-4 flex-wrap">
            <span class="badge text-bg-warning p-2">
                <i class="bi bi-hourglass-split me-1"></i>
                {{ counts.pending }} pendente(s)
            </span>

            <span class="badge text-bg-success p-2">
                <i class="bi bi-check2-all me-1"></i>
                {{ counts.approved }} aprovada(s)
            </span>

            <span class="badge text-bg-danger p-2">
                <i class="bi bi-x-circle me-1"></i>
                {{ counts.rejected }} rejeitada(s)
            </span>
        </div>

        <!-- LOADING -->
        <div v-if="loading" class="text-center py-5">
            <div class="spinner-border text-primary"></div>
            <div class="text-muted mt-2">A carregar questões...</div>
        </div>

        <!-- VAZIO -->
        <div
            v-else-if="questions.length === 0"
            class="text-center text-muted py-5"
        >
            <i class="bi bi-inbox" style="font-size: 2rem;"></i>
            <p class="mt-2 mb-0">
                Nenhuma questão extraída para este exame.
            </p>
            <button
                type="button"
                class="btn btn-outline-primary mt-3"
                @click="goBack"
            >
                Enviar PDF e extrair
            </button>
        </div>

        <!-- QUESTÕES -->
        <div v-else class="row g-4">
            <div
                v-for="question in questions"
                :key="question.id"
                class="col-12"
            >
                <div class="card border-0 shadow-sm">
                    <div class="card-header bg-white py-3 d-flex justify-content-between align-items-center">
                        <div class="d-flex align-items-center">
                            <span class="badge text-bg-primary me-2">
                                Nº {{ question.question_number }}
                            </span>

                            <span
                                class="badge"
                                :class="statusClass(question.status)"
                            >
                                {{ statusLabel(question.status) }}
                            </span>
                        </div>

                        <span
                            v-if="question.page_number"
                            class="text-muted small"
                        >
                            Página {{ question.page_number }}
                        </span>
                    </div>

                    <div class="card-body">
                        <!-- ENUNCIADO -->
                        <label class="form-label fw-semibold">Enunciado</label>

                        <textarea
                            v-model="question.statement"
                            class="form-control mb-3"
                            rows="2"
                            :disabled="question.status === 'approved'"
                        ></textarea>

                        <!-- TÓPICO -->
                        <label class="form-label fw-semibold">Tópico</label>

                        <select
                            v-model="question.topic_id"
                            class="form-select mb-3"
                            :disabled="question.status === 'approved'"
                        >
                            <option :value="null" disabled>
                                Selecione o tópico
                            </option>

                            <option
                                v-for="topic in topics"
                                :key="topic.id"
                                :value="topic.id"
                            >
                                {{ topic.name }}
                            </option>
                        </select>

                        <!-- ALTERNATIVAS -->
                        <label class="form-label fw-semibold">
                            Alternativas
                            <span class="text-muted fw-normal">
                                (selecione a correta)
                            </span>
                        </label>

                        <div
                            v-for="option in question.options"
                            :key="option.option_letter"
                            class="d-flex align-items-center gap-2 mb-2"
                        >
                            <input
                                type="radio"
                                class="form-check-input flex-shrink-0"
                                :name="`correct-${question.id}`"
                                :checked="option.is_correct === true"
                                :disabled="question.status === 'approved'"
                                @change="markCorrect(question, option)"
                            />

                            <span class="badge text-bg-light border flex-shrink-0">
                                {{ option.option_letter }}
                            </span>

                            <input
                                v-model="option.option_text"
                                type="text"
                                class="form-control form-control-sm"
                                :disabled="question.status === 'approved'"
                            />
                        </div>

                        <div
                            v-if="question.options.length < 2"
                            class="text-danger small mt-1"
                        >
                            Esta questão precisa de pelo menos duas alternativas.
                        </div>
                    </div>

                    <!-- AÇÕES -->
                    <div
                        v-if="question.status !== 'approved'"
                        class="card-footer bg-white d-flex gap-2 justify-content-end"
                    >
                        <button
                            type="button"
                            class="btn btn-outline-secondary btn-sm"
                            :disabled="savingId === question.id"
                            @click="saveQuestion(question)"
                        >
                            <span
                                v-if="savingId === question.id"
                                class="spinner-border spinner-border-sm me-1"
                            ></span>
                            <i v-else class="bi bi-save me-1"></i>
                            Guardar
                        </button>

                        <button
                            type="button"
                            class="btn btn-outline-danger btn-sm"
                            :disabled="savingId === question.id"
                            @click="rejectQuestion(question)"
                        >
                            <i class="bi bi-x-lg me-1"></i>
                            Rejeitar
                        </button>

                        <button
                            type="button"
                            class="btn btn-success btn-sm"
                            :disabled="savingId === question.id"
                            @click="approveQuestion(question)"
                        >
                            <i class="bi bi-check-lg me-1"></i>
                            Aprovar
                        </button>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>
