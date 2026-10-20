<script setup>
import { ref, computed, onMounted, onUnmounted } from "vue";
import { useRouter } from "vue-router";
import api from "../services/api.js";

// =====================================================
// ESTADO
// =====================================================

const router = useRouter();

const exams = ref([]);
const subjects = ref([]);

const selectedExamId = ref("");
const documents = ref([]);
const extractedCount = ref(0);

const loading = ref(false);
const loadingDocs = ref(false);
const uploading = ref("");        // "exam" | "answer_key" | ""
const extracting = ref(false);
const jobMessage = ref("");

const error = ref("");
const success = ref("");

const examFile = ref(null);
const answerFile = ref(null);

let pollTimer = null;

// =====================================================
// CARREGAR DADOS
// =====================================================

const loadExams = async () => {
    loading.value = true;
    error.value = "";

    try {
        const [examsRes, subjectsRes] = await Promise.all([
            api.get("/exams"),
            api.get("/subjects")
        ]);

        exams.value = examsRes.data.exams || [];
        subjects.value =
            subjectsRes.data.subjects || subjectsRes.data || [];
    } catch (err) {
        console.error("Erro ao carregar exames:", err);
        error.value =
            err.response?.data?.message ||
            "Não foi possível carregar os exames.";
    } finally {
        loading.value = false;
    }
};

const selectedExam = computed(() =>
    exams.value.find(exam => exam.id === Number(selectedExamId.value))
);

const getSubjectName = (exam) => {
    if (!exam) return "";

    const fromInclude = exam.subject?.name;

    if (fromInclude) return fromInclude;

    const subject = subjects.value.find(
        item => item.id === exam.subject_id
    );

    return subject ? subject.name : "—";
};

// =====================================================
// DOCUMENTOS
// =====================================================

const loadDocuments = async () => {
    if (!selectedExamId.value) {
        documents.value = [];
        extractedCount.value = 0;
        return;
    }

    loadingDocs.value = true;
    error.value = "";

    try {
        const [docsRes, questionsRes] = await Promise.all([
            api.get(`/exams/${selectedExamId.value}/documents`),
            api.get(
                `/extraction/exams/${selectedExamId.value}/questions`
            )
        ]);

        documents.value = docsRes.data.documents || [];
        extractedCount.value =
            (questionsRes.data.questions || []).length;
    } catch (err) {
        console.error("Erro ao carregar documentos:", err);
        error.value =
            err.response?.data?.message ||
            "Não foi possível carregar os documentos.";
    } finally {
        loadingDocs.value = false;
    }
};

const onSelectExam = () => {
    success.value = "";
    error.value = "";
    examFile.value = null;
    answerFile.value = null;
    loadDocuments();
};

const documentsByType = (type) =>
    documents.value.filter(doc => doc.document_type === type);

const latestDocument = (type) => documentsByType(type)[0] || null;

// =====================================================
// UPLOAD
// =====================================================

const pickFile = (event, target) => {
    const file = event.target.files?.[0] || null;

    if (target === "exam") {
        examFile.value = file;
    } else {
        answerFile.value = file;
    }
};

const uploadDocument = async (documentType) => {
    error.value = "";
    success.value = "";

    const file =
        documentType === "exam" ? examFile.value : answerFile.value;

    if (!selectedExamId.value) {
        error.value = "Selecione um exame.";
        return;
    }

    if (!file) {
        error.value =
            documentType === "exam"
                ? "Escolha o PDF do enunciado."
                : "Escolha o PDF do gabarito.";
        return;
    }

    uploading.value = documentType;

    try {
        const formData = new FormData();
        formData.append("document", file);
        formData.append("document_type", documentType);

        const response = await api.post(
            `/exams/${selectedExamId.value}/documents`,
            formData
        );

        success.value =
            response.data.message || "Documento enviado.";

        if (documentType === "exam") {
            examFile.value = null;
        } else {
            answerFile.value = null;
        }

        await loadDocuments();
    } catch (err) {
        console.error("Erro no upload:", err);
        error.value =
            err.response?.data?.message ||
            "Não foi possível enviar o documento.";
    } finally {
        uploading.value = "";
    }
};

// =====================================================
// EXTRAÇÃO
// =====================================================

const extractDocument = async (documentId) => {
    error.value = "";
    success.value = "";

    extracting.value = true;
    jobMessage.value = "A criar o processo de extração...";

    try {
        const response = await api.post(
            `/extraction/exams/${selectedExamId.value}/extract`,
            { document_id: documentId }
        );

        const jobId = response.data.job?.id;

        await pollJob(jobId);
    } catch (err) {
        console.error("Erro na extração:", err);
        error.value =
            err.response?.data?.message ||
            "Não foi possível extrair as questões.";
        jobMessage.value = "";
        extracting.value = false;
    }
};

const pollJob = async (jobId) => {
    const maxAttempts = 100;
    let attempt = 0;

    const check = async () => {
        attempt += 1;

        try {
            const response = await api.get(
                `/extraction/jobs/${jobId}`
            );

            const job = response.data.job;

            if (job?.status === "completed") {
                jobMessage.value = "";
                extracting.value = false;

                success.value =
                    `${job.total_questions} questão(ões) extraída(s). ` +
                    "Revise e aprove antes de publicar.";

                await loadDocuments();
                return;
            }

            if (job?.status === "failed") {
                jobMessage.value = "";
                extracting.value = false;

                error.value =
                    job.error_message ||
                    "A extração falhou.";
                return;
            }

            jobMessage.value = "A extrair questões do PDF...";

            if (attempt >= maxAttempts) {
                extracting.value = false;
                jobMessage.value = "";
                error.value =
                    "A extração demorou demasiado tempo. Atualize a página.";
                return;
            }

            pollTimer = setTimeout(check, 1200);
        } catch (err) {
            extracting.value = false;
            jobMessage.value = "";
            error.value =
                err.response?.data?.message ||
                "Erro ao consultar o processo de extração.";
        }
    };

    await check();
};

const openReview = () => {
    router.push({
        name: "ExamExtractionReview",
        params: { examId: selectedExamId.value }
    });
};

// =====================================================
// AUXILIARES
// =====================================================

const fileUrl = (doc) => {
    const base = (api.defaults.baseURL || "")
        .replace(/\/api\/?$/, "");

    const url = `${base}/uploads/exams/${doc.file_name}`;

    // O backend exige admin para /uploads/exams/* e
    // este link abre em nova aba sem header Authorization,
    // por isso o token admin vai na query.
    const token = localStorage.getItem("token");

    return token
        ? `${url}?token=${encodeURIComponent(token)}`
        : url;
};

const formatBytes = (size) => {
    if (!size) return "—";
    if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`;
    return `${(size / (1024 * 1024)).toFixed(1)} MB`;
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

const statusLabel = (status) => {
    const labels = {
        uploaded: "Enviado",
        processing: "A processar",
        processed: "Pronto",
        failed: "Erro"
    };
    return labels[status] || status;
};

const statusClass = (status) => {
    const classes = {
        uploaded: "text-bg-secondary",
        processing: "text-bg-info",
        processed: "text-bg-success",
        failed: "text-bg-danger"
    };
    return classes[status] || "text-bg-light";
};

const parsedAnswers = (doc) => {
    if (!doc?.parsed_answers) return null;

    try {
        const answers = JSON.parse(doc.parsed_answers);
        return Object.keys(answers).length > 0 ? answers : null;
    } catch {
        return null;
    }
};

const answersPreview = (answers) => {
    if (!answers) return "";

    return Object.keys(answers)
        .sort((a, b) => Number(a) - Number(b))
        .slice(0, 15)
        .map(number => `${number}-${answers[number]}`)
        .join("  ");
};

onMounted(loadExams);

onUnmounted(() => {
    if (pollTimer) clearTimeout(pollTimer);
});
</script>

<template>
    <div>
        <!-- HEADER -->
        <div class="d-flex justify-content-between align-items-center mb-4">
            <div>
                <h2 class="fw-bold mb-1">Documentos de exames</h2>

                <p class="text-muted mb-0">
                    Envie o PDF do enunciado, extraia as questões e
                    carregue o gabarito de respostas.
                </p>
            </div>

            <button
                type="button"
                class="btn btn-outline-primary"
                :disabled="!selectedExamId || extractedCount === 0"
                @click="openReview"
            >
                <i class="bi bi-clipboard-check me-2"></i>
                Rever questões
                <span v-if="extractedCount" class="badge text-bg-primary ms-2">
                    {{ extractedCount }}
                </span>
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

        <!-- SELEÇÃO DE EXAME -->
        <div class="card border-0 shadow-sm mb-4">
            <div class="card-body">
                <label class="form-label fw-semibold">
                    <i class="bi bi-journal-text me-2"></i>
                    Exame
                </label>

                <select
                    v-model="selectedExamId"
                    class="form-select"
                    :disabled="loading"
                    @change="onSelectExam"
                >
                    <option value="">
                        {{ loading ? "A carregar exames..." : "Selecione um exame" }}
                    </option>

                    <option
                        v-for="exam in exams"
                        :key="exam.id"
                        :value="exam.id"
                    >
                        #{{ exam.id }} — {{ exam.title }}
                        ({{ exam.year }}) · {{ getSubjectName(exam) }}
                    </option>
                </select>
            </div>
        </div>

        <!-- PROGRESSO DA EXTRAÇÃO -->
        <div
            v-if="extracting"
            class="alert alert-info d-flex align-items-center"
        >
            <div class="spinner-border spinner-border-sm me-3"></div>
            <div>
                <strong>A extrair questões</strong> —
                {{ jobMessage || "A processar o documento..." }}
            </div>
        </div>

        <!-- DOCUMENTOS -->
        <div v-if="selectedExamId" class="row g-4">

            <!-- ENUNCIADO -->
            <div class="col-lg-6">
                <div class="card border-0 shadow-sm h-100">
                    <div class="card-header bg-white py-3">
                        <h6 class="mb-0 fw-semibold">
                            <i class="bi bi-file-earmark-text me-2"></i>
                            Enunciado (PDF do exame)
                        </h6>
                    </div>

                    <div class="card-body">
                        <div class="mb-3">
                            <input
                                type="file"
                                class="form-control"
                                accept="application/pdf"
                                @change="pickFile($event, 'exam')"
                            />

                            <div class="form-text">
                                PDF com as questões do exame (texto selecionável).
                            </div>
                        </div>

                        <button
                            type="button"
                            class="btn btn-primary"
                            :disabled="uploading === 'exam' || !examFile"
                            @click="uploadDocument('exam')"
                        >
                            <span
                                v-if="uploading === 'exam'"
                                class="spinner-border spinner-border-sm me-2"
                            ></span>
                            <i v-else class="bi bi-upload me-2"></i>
                            Enviar enunciado
                        </button>

                        <hr />

                        <!-- lista de documentos -->
                        <div v-if="loadingDocs" class="text-center py-3">
                            <div class="spinner-border spinner-border-sm text-primary"></div>
                        </div>

                        <div
                            v-else-if="documentsByType('exam').length === 0"
                            class="text-muted"
                        >
                            Nenhum enunciado enviado.
                        </div>

                        <ul v-else class="list-group list-group-flush">
                            <li
                                v-for="doc in documentsByType('exam')"
                                :key="doc.id"
                                class="list-group-item px-0"
                            >
                                <div class="d-flex justify-content-between align-items-start">
                                    <div>
                                        <a
                                            :href="fileUrl(doc)"
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            class="fw-semibold text-decoration-none"
                                        >
                                            {{ doc.original_name }}
                                        </a>

                                        <div class="text-muted small">
                                            {{ formatBytes(doc.file_size) }}
                                            <template v-if="doc.pages">
                                                · {{ doc.pages }} página(s)
                                            </template>
                                            · {{ formatDate(doc.createdAt) }}
                                        </div>
                                    </div>

                                    <span
                                        class="badge"
                                        :class="statusClass(doc.status)"
                                    >
                                        {{ statusLabel(doc.status) }}
                                    </span>
                                </div>

                                <button
                                    type="button"
                                    class="btn btn-sm btn-outline-primary mt-2"
                                    :disabled="extracting"
                                    @click="extractDocument(doc.id)"
                                >
                                    <i class="bi bi-magic me-1"></i>
                                    Extrair questões
                                </button>
                            </li>
                        </ul>
                    </div>
                </div>
            </div>

            <!-- GABARITO -->
            <div class="col-lg-6">
                <div class="card border-0 shadow-sm h-100">
                    <div class="card-header bg-white py-3">
                        <h6 class="mb-0 fw-semibold">
                            <i class="bi bi-list-check me-2"></i>
                            Gabarito (PDF de respostas)
                        </h6>
                    </div>

                    <div class="card-body">
                        <div class="mb-3">
                            <input
                                type="file"
                                class="form-control"
                                accept="application/pdf"
                                @change="pickFile($event, 'answer_key')"
                            />

                            <div class="form-text">
                                PDF com as respostas corretas, no formato
                                "1-A", "2-B", ...
                            </div>
                        </div>

                        <button
                            type="button"
                            class="btn btn-primary"
                            :disabled="uploading === 'answer_key' || !answerFile"
                            @click="uploadDocument('answer_key')"
                        >
                            <span
                                v-if="uploading === 'answer_key'"
                                class="spinner-border spinner-border-sm me-2"
                            ></span>
                            <i v-else class="bi bi-upload me-2"></i>
                            Enviar gabarito
                        </button>

                        <hr />

                        <div v-if="loadingDocs" class="text-center py-3">
                            <div class="spinner-border spinner-border-sm text-primary"></div>
                        </div>

                        <div
                            v-else-if="latestDocument('answer_key') === null"
                            class="text-muted"
                        >
                            Nenhum gabarito enviado.
                        </div>

                        <template v-else>
                            <div
                                v-for="doc in documentsByType('answer_key')"
                                :key="doc.id"
                                class="mb-3"
                            >
                                <div class="d-flex justify-content-between align-items-start">
                                    <a
                                        :href="fileUrl(doc)"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        class="fw-semibold text-decoration-none"
                                    >
                                        {{ doc.original_name }}
                                    </a>

                                    <span
                                        class="badge"
                                        :class="statusClass(doc.status)"
                                    >
                                        {{ statusLabel(doc.status) }}
                                    </span>
                                </div>

                                <div class="text-muted small">
                                    {{ formatBytes(doc.file_size) }}
                                    · {{ formatDate(doc.createdAt) }}
                                </div>

                                <div
                                    v-if="parsedAnswers(doc)"
                                    class="badge text-bg-success mt-1"
                                >
                                    <i class="bi bi-check2-all me-1"></i>
                                    {{ Object.keys(parsedAnswers(doc)).length }}
                                    respostas lidas
                                </div>

                                <div
                                    v-else
                                    class="badge text-bg-warning mt-1"
                                >
                                    <i class="bi bi-exclamation-circle me-1"></i>
                                    0 respostas lidas — verifique o formato
                                </div>

                                <div
                                    v-if="parsedAnswers(doc)"
                                    class="small text-muted mt-1"
                                >
                                    {{ answersPreview(parsedAnswers(doc)) }}
                                    <template
                                        v-if="
                                            Object.keys(parsedAnswers(doc)).length > 15
                                        "
                                    >
                                        ...
                                    </template>
                                </div>
                            </div>
                        </template>
                    </div>
                </div>
            </div>
        </div>

        <!-- SEM EXAME SELECIONADO -->
        <div v-else class="text-center text-muted py-5">
            <i class="bi bi-inbox" style="font-size: 2rem;"></i>
            <p class="mt-2 mb-0">
                Selecione um exame para gerir os seus documentos.
            </p>
        </div>
    </div>
</template>
