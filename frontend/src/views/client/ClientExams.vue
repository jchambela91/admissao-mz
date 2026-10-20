<script setup>
import { ref, computed, onMounted, nextTick } from "vue";
import { useRoute, useRouter } from "vue-router";
import api from "../../services/api.js";
import ClientHeader from "../../components/client/ClientHeader.vue";

const router = useRouter();
const route = useRoute();
const subjects = ref([]);
const exams = ref([]);

const selectedSubject = ref(String(route.query.subject || ""));
const loadingSubjects = ref(false);
const loadingExams = ref(false);
const startingExam = ref(false);
const loadingDocId = ref(null);

// ======================================================
// ABRIR DOCUMENTO DO EXAME (ENUNCIADO)
// O endpoint exige Authorization, por isso não usamos
// <a href>: descarregamos o PDF como blob e mostramo-lo
// num visualizador embutido (iframe). Assim não há
// dependência de pop-ups nem de nova janela.
// ======================================================
const docPreview = ref(null);

const openDocument = async (exam) => {

    if (!exam?.document_url || loadingDocId.value) {
        return;
    }

    loadingDocId.value = exam.id;
    errorMessage.value = "";

    try {
        // O axios já tem baseURL com /api e o
        // document_url vem como caminho completo
        // (/api/...). Sem remover o prefixo o pedido
        // ficaria /api/api/... e daria 404.
        const endpoint = exam.document_url.replace(/^\/api/, "");

        const response = await api.get(
            endpoint,
            {
                responseType: "blob",

                headers: {
                    // O interceptor escolhe o token pelo prefixo da
                    // URL e esta rota não está nas clientRoutes,
                    // por isso enviamos o token de estudante aqui.
                    Authorization:
                        `Bearer ${
                            localStorage.getItem("client_token")
                        }`
                }
            }
        );

        const blob = new Blob(
            [response.data],
            { type: "application/pdf" }
        );

        docPreview.value = {
            url: URL.createObjectURL(blob),
            title: exam.title
        };

    } catch (error) {
        console.error("Erro ao abrir documento:", error);

        errorMessage.value =
            error.response?.data?.message ||
            "Não foi possível abrir o documento do exame.";

    } finally {
        loadingDocId.value = null;
    }
};

const closeDocPreview = () => {
    if (docPreview.value) {
        URL.revokeObjectURL(docPreview.value.url);
        docPreview.value = null;
    }
};

const errorMessage = ref("");
const successMessage = ref("");

/*
|--------------------------------------------------------------------------
| Carregar disciplinas
|--------------------------------------------------------------------------
*/
const loadSubjects = async () => {
    loadingSubjects.value = true;
    errorMessage.value = "";

    try {
        const response = await api.get("/subjects");

        subjects.value =
            response.data.subjects ||
            response.data.data ||
            response.data ||
            [];
    } catch (error) {
        console.error("Erro ao carregar disciplinas:", error);

        errorMessage.value =
            error.response?.data?.message ||
            "Não foi possível carregar as disciplinas.";
    } finally {
        loadingSubjects.value = false;
    }
};

/*
|--------------------------------------------------------------------------
| Carregar exames publicados da disciplina
|--------------------------------------------------------------------------
*/
const loadExams = async () => {
    loadingExams.value = true;
    errorMessage.value = "";
    successMessage.value = "";

    try {
        const response = await api.get("/exams/published");

        exams.value =
            response.data.exams ||
            response.data.data ||
            response.data ||
            [];
    } catch (error) {
        console.error("Erro ao carregar exames:", error);

        exams.value = [];

        errorMessage.value =
            error.response?.data?.message ||
            "Não foi possível carregar os exames desta disciplina.";
    } finally {
        loadingExams.value = false;
    }
};

/*
|--------------------------------------------------------------------------
| Quando muda a disciplina
|--------------------------------------------------------------------------
*/
const changeSubject = async () => {
    // O filtro é local e opcional: a lista completa já está carregada.
};

/*
|--------------------------------------------------------------------------
| Iniciar exame
|--------------------------------------------------------------------------
*/
const startExam = async (exam) => {
    if (!exam?.id) {
        return;
    }

    const confirmed = window.confirm(
        `Deseja iniciar o exame "${exam.title}"?`
    );

    if (!confirmed) {
        return;
    }

    startingExam.value = true;
    errorMessage.value = "";
    successMessage.value = "";

    try {
        const response = await api.post(
            `/exam-attempts/exam/${exam.id}/start`
        );

        const attempt =
            response.data.attempt ||
            response.data.examAttempt ||
            response.data.data ||
            response.data;

        if (!attempt?.id) {
            throw new Error(
                "A API não devolveu o ID da tentativa."
            );
        }

        successMessage.value = "Exame iniciado com sucesso.";

        /*
         * Ir diretamente para a tela de realização.
         */
        router.push({
            name: "ClientExamRunner",
            params: {
                attemptId: attempt.id
            }
        });
    } catch (error) {
        console.error("Erro ao iniciar exame:", error);

        errorMessage.value =
            error.response?.data?.message ||
            "Não foi possível iniciar o exame.";
    } finally {
        startingExam.value = false;
    }
};

/*
|--------------------------------------------------------------------------
| Formatação
|--------------------------------------------------------------------------
*/
const formatDuration = (minutes) => {
    if (!minutes) {
        return "Sem limite definido";
    }

    if (minutes < 60) {
        return `${minutes} minutos`;
    }

    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;

    if (remainingMinutes === 0) {
        return hours === 1
            ? "1 hora"
            : `${hours} horas`;
    }

    return `${hours}h ${remainingMinutes}min`;
};

const examTypeLabel = (type) => {
    const labels = {
        admission: "Exame de Admissão",
        mock: "Simulado",
        practice: "Prática"
    };

    return labels[type] || type || "Exame";
};

/*
|--------------------------------------------------------------------------
| Exames filtrados
|--------------------------------------------------------------------------
*/
const publishedExams = computed(() => {
    return exams.value.filter((exam) => {
        return !exam.status || exam.status === "published";
    });
});

const filteredExams = computed(() => {
    if (!selectedSubject.value) return publishedExams.value;
    return publishedExams.value.filter(
        (exam) => String(exam.subject_id) === String(selectedSubject.value)
    );
});

/*
|--------------------------------------------------------------------------
| Histórico de tentativas
|--------------------------------------------------------------------------
*/
const attempts = ref([]);
const loadingAttempts = ref(false);

const loadAttempts = async () => {
    loadingAttempts.value = true;

    try {
        const response = await api.get(
            "/exam-attempts/my"
        );

        attempts.value =
            response.data.attempts || [];
    } catch (error) {
        console.error("Erro ao carregar tentativas:", error);

        attempts.value = [];
    } finally {
        loadingAttempts.value = false;
    }
};

const attemptStatusLabel = (status) => {
    const labels = {
        in_progress: "Em curso",
        submitted: "Submetido",
        expired: "Tempo esgotado",
        cancelled: "Cancelado"
    };

    return labels[status] || status || "—";
};

const attemptStatusClass = (status) => {
    const classes = {
        in_progress: "text-bg-warning",
        submitted: "text-bg-success",
        expired: "text-bg-danger",
        cancelled: "text-bg-secondary"
    };

    return classes[status] || "text-bg-secondary";
};

const formatDateTime = (date) => {
    if (!date) return "—";

    return new Date(date).toLocaleString("pt-MZ", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    });
};

const openAttempt = (attempt) => {
    const name =
        attempt.status === "in_progress"
            ? "ClientExamRunner"
            : "ClientExamResult";

    router.push({
        name,
        params: { attemptId: attempt.id }
    });
};

const repeatAttempt = (attempt) => {
    if (attempt.exam) {
        startExam(attempt.exam);
    }
};

/*
|--------------------------------------------------------------------------
| Inicialização
|--------------------------------------------------------------------------
*/
onMounted(async () => {
    await Promise.all([loadSubjects(), loadAttempts(), loadExams()]);
    if (route.query.focus === "subject") {
        await nextTick();
        const subjectFilter = document.getElementById("client-exams-subject-filter");
        subjectFilter?.scrollIntoView({ behavior: "smooth", block: "center" });
        subjectFilter?.focus({ preventScroll: true });
    }
});
</script>

<template>
    <div class="client-exams-page">

        <ClientHeader />
        <div class="client-exams-content">

        <!-- HEADER -->
        <section class="page-header">
            <div>
                <span class="eyebrow">
                    ÁREA DO ESTUDANTE
                </span>

                <h1>
                    Meus Exames
                </h1>

                <p>
                    Consulte os exames disponíveis e inicie a sua preparação. O filtro por disciplina é opcional.
                </p>
            </div>

            <div class="header-icon">
                <i class="bi bi-journal-check"></i>
            </div>
        </section>

        <!-- MENSAGEM DE ERRO -->
        <div
            v-if="errorMessage"
            class="alert alert-danger alert-dismissible fade show"
            role="alert"
        >
            <i class="bi bi-exclamation-triangle me-2"></i>

            {{ errorMessage }}

            <button
                type="button"
                class="btn-close"
                @click="errorMessage = ''"
            ></button>
        </div>

        <!-- MENSAGEM DE SUCESSO -->
        <div
            v-if="successMessage"
            class="alert alert-success alert-dismissible fade show"
            role="alert"
        >
            <i class="bi bi-check-circle me-2"></i>

            {{ successMessage }}

            <button
                type="button"
                class="btn-close"
                @click="successMessage = ''"
            ></button>
        </div>

        <!-- HISTÓRICO DE TENTATIVAS -->
        <section class="mt-4">
            <div class="d-flex justify-content-between align-items-center mb-3">
                <h5 class="fw-bold mb-0">
                    <i class="bi bi-clock-history me-2"></i>
                    As minhas tentativas
                </h5>

                <span class="badge text-bg-light border">
                    {{ attempts.length }} tentativa(s)
                </span>
            </div>

            <div
                v-if="loadingAttempts"
                class="text-center py-4"
            >
                <div class="spinner-border text-primary"></div>
            </div>

            <div
                v-else-if="attempts.length === 0"
                class="text-muted py-3"
            >
                Ainda não realizou nenhum exame.
            </div>

            <div v-else class="card border-0 shadow-sm">
                <ul class="list-group list-group-flush">
                    <li
                        v-for="attempt in attempts"
                        :key="attempt.id"
                        class="list-group-item d-flex justify-content-between align-items-center flex-wrap gap-2 py-2"
                    >
                        <div>
                            <div class="fw-semibold">
                                {{ attempt.exam?.title || "Exame" }}
                                <span class="text-muted fw-normal">
                                    ({{ attempt.exam?.year }})
                                </span>
                            </div>

                            <div class="text-muted small">
                                <i class="bi bi-calendar-event me-1"></i>
                                {{ formatDateTime(attempt.started_at) }}

                                <template v-if="attempt.status !== 'in_progress'">
                                    · {{ attempt.correct_answers }}/{{ attempt.total_questions }} corretas
                                    · {{ Number(attempt.percentage || 0) }}%
                                </template>
                            </div>
                        </div>

                        <div class="d-flex align-items-center gap-2">
                            <span
                                class="badge"
                                :class="attemptStatusClass(attempt.status)"
                            >
                                {{ attemptStatusLabel(attempt.status) }}
                            </span>

                            <button
                                type="button"
                                class="btn btn-sm btn-outline-primary"
                                @click="openAttempt(attempt)"
                            >
                                <template v-if="attempt.status === 'in_progress'">
                                    <i class="bi bi-play-circle me-1"></i>
                                    Continuar
                                </template>

                                <template v-else>
                                    <i class="bi bi-clipboard-check me-1"></i>
                                    Ver resultado
                                </template>
                            </button>

                            <button
                                v-if="attempt.status !== 'in_progress' && attempt.exam"
                                type="button"
                                class="btn btn-sm btn-outline-secondary"
                                :disabled="startingExam"
                                @click="repeatAttempt(attempt)"
                            >
                                <i class="bi bi-arrow-repeat me-1"></i>
                                Repetir
                            </button>
                        </div>
                    </li>
                </ul>
            </div>
        </section>

        <!-- FILTRO -->
        <section class="filter-card">

            <div class="filter-icon">
                <i class="bi bi-book"></i>
            </div>

            <div class="filter-content">

                <label for="client-exams-subject-filter">
                    Filtrar por disciplina <span class="text-muted">(opcional)</span>
                </label>

                <select
                    id="client-exams-subject-filter"
                    v-model="selectedSubject"
                    class="form-select"
                    :disabled="loadingSubjects"
                    @change="changeSubject"
                >
                    <option value="">
                        Todas as disciplinas
                    </option>

                    <option
                        v-for="subject in subjects"
                        :key="subject.id"
                        :value="subject.id"
                    >
                        {{ subject.name }}
                    </option>
                </select>

            </div>

        </section>

        <!-- LOADING EXAMES -->
        <div
            v-if="loadingExams"
            class="loading-state"
        >
            <div
                class="spinner-border"
                role="status"
            ></div>

            <p>
                A carregar exames...
            </p>
        </div>

        <!-- NENHUM EXAME -->
        <div
            v-else-if="filteredExams.length === 0"
            class="empty-state"
        >
            <div class="empty-icon">
                <i class="bi bi-file-earmark-x"></i>
            </div>

            <h3>
                Nenhum exame disponível
            </h3>

            <p>
                {{ selectedSubject
                    ? 'Não há exames publicados para esta disciplina.'
                    : 'Ainda não existem exames publicados.'
                }}
            </p>
        </div>

        <!-- EXAMES -->
        <section
            v-else
            class="exams-section"
        >

            <div class="section-heading">
                <div>
                    <span>
                        EXAMES DISPONÍVEIS
                    </span>

                    <h2>
                        Prepare-se para o seu exame
                    </h2>
                </div>

                <div class="exam-counter">
                    {{ filteredExams.length }}
                    exame(s)
                </div>
            </div>

            <div class="row g-3">

                <div
                    v-for="exam in filteredExams"
                    :key="exam.id"
                    class="col-md-6 col-xl-3"
                >

                    <article class="exam-card">

                        <!-- CARD TOPO -->
                        <div class="exam-card-top">

                            <div class="exam-icon">
                                <i class="bi bi-file-earmark-text"></i>
                            </div>

                            <span class="status-badge">
                                Disponível
                            </span>

                        </div>

                        <!-- TÍTULO -->
                        <div class="exam-body">

                            <div class="exam-type">
                                {{ examTypeLabel(exam.exam_type) }}
                            </div>

                            <h3>
                                {{ exam.title }}
                            </h3>

                            <p
                                v-if="exam.description"
                                class="description"
                            >
                                {{ exam.description }}
                            </p>

                            <div class="exam-info">

                                <div class="info-item">
                                    <i class="bi bi-calendar3"></i>

                                    <span>
                                        Ano:
                                        <strong>
                                            {{ exam.year }}
                                        </strong>
                                    </span>
                                </div>

                                <div class="info-item">
                                    <i class="bi bi-clock"></i>

                                    <span>
                                        Duração:
                                        <strong>
                                            {{ formatDuration(exam.duration_minutes) }}
                                        </strong>
                                    </span>
                                </div>

                                <div class="info-item">
                                    <i class="bi bi-list-ol"></i>

                                    <span>
                                        Questões:
                                        <strong>
                                            {{ exam.total_questions || 0 }}
                                        </strong>
                                    </span>
                                </div>

                                <div class="info-item">
                                    <i class="bi bi-award"></i>

                                    <span>
                                        Cotação:
                                        <strong>
                                            {{ exam.total_marks || 0 }}
                                        </strong>
                                    </span>
                                </div>

                            </div>

                        </div>

                        <!-- CARD FOOTER -->
                        <div class="exam-footer">

                            <button
                                v-if="exam.document_url"
                                type="button"
                                class="btn-doc"
                                :disabled="loadingDocId === exam.id"
                                @click="openDocument(exam)"
                            >

                                <span
                                    v-if="loadingDocId === exam.id"
                                    class="spinner-border spinner-border-sm me-2"
                                ></span>

                                <i
                                    v-else
                                    class="bi bi-file-earmark-pdf me-2"
                                ></i>

                                {{
                                    loadingDocId === exam.id
                                        ? "A abrir..."
                                        : "Ver documento"
                                }}
                            </button>

                            <button
                                type="button"
                                class="btn-start"
                                :disabled="startingExam"
                                @click="startExam(exam)"
                            >
                                <span
                                    v-if="startingExam"
                                    class="spinner-border spinner-border-sm me-2"
                                ></span>

                                <i
                                    v-else
                                    class="bi bi-play-circle me-2"
                                ></i>

                                {{
                                    startingExam
                                        ? "A iniciar..."
                                        : "Iniciar exame"
                                }}
                            </button>

                        </div>

                    </article>

                </div>

            </div>

        </section>

        <!-- ============================================== -->
        <!-- VISUALIZADOR DO DOCUMENTO DO EXAME             -->
        <!-- ============================================== -->
        <div
            v-if="docPreview"
            class="doc-overlay"
            @click.self="closeDocPreview"
        >
            <div class="doc-viewer">

                <div class="doc-viewer-header">
                    <span class="doc-viewer-title">
                        <i
                            class="bi bi-file-earmark-pdf me-2"
                        ></i>

                        {{ docPreview.title }}
                    </span>

                    <span class="doc-viewer-actions">
                        <a
                            :href="docPreview.url"
                            download="documento.pdf"
                            class="doc-viewer-download"
                        >
                            <i class="bi bi-download me-1"></i>
                            Descarregar
                        </a>

                        <button
                            type="button"
                            class="doc-viewer-close"
                            @click="closeDocPreview"
                        >
                            <i class="bi bi-x-lg me-1"></i>
                            Fechar
                        </button>
                    </span>
                </div>

                <iframe
                    :src="docPreview.url"
                    class="doc-frame"
                    title="Documento do exame"
                ></iframe>

            </div>
        </div>

        </div>
    </div>
</template>

<style scoped>
.client-exams-page {
    min-height: 100vh;
    background:
        linear-gradient(
            135deg,
            #f8fafc 0%,
            #eaf4f8 100%
        );
}

.client-exams-content {
    padding: 30px;
}

/* HEADER */

.page-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 18px;
    margin-bottom: 22px;
    padding: 22px 25px;
    border-radius: 18px;
    color: white;
    background:
        linear-gradient(
            135deg,
            #2d607e,
            #234d68
        );
    box-shadow: 0 15px 35px rgba(45, 96, 126, 0.18);
}

.eyebrow {
    display: block;
    margin-bottom: 8px;
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 2px;
    opacity: 0.85;
}

.page-header h1 {
    margin: 0 0 7px;
    font-size: 28px;
    font-weight: 800;
}

.page-header p {
    max-width: 600px;
    margin: 0;
    font-size: .9rem;
    line-height: 1.5;
    opacity: 0.9;
}

.header-icon {
    display: flex;
    justify-content: center;
    align-items: center;
    min-width: 70px;
    height: 70px;
    border-radius: 18px;
    background: rgba(255, 255, 255, 0.14);
    font-size: 32px;
}

/* FILTER */

.filter-card {
    display: flex;
    align-items: center;
    gap: 14px;
    margin-bottom: 26px;
    padding: 15px 17px;
    border: 1px solid #e5e7eb;
    border-radius: 14px;
    background: white;
    box-shadow: 0 8px 25px rgba(15, 23, 42, 0.05);
}

.filter-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 44px;
    height: 44px;
    flex-shrink: 0;
    border-radius: 12px;
    background: #eaf4f8;
    color: #2d607e;
    font-size: 20px;
}

.filter-content {
    width: 100%;
}

.filter-content label {
    display: block;
    margin-bottom: 7px;
    font-weight: 700;
    color: #1e293b;
}

.filter-content .form-select {
    min-height: 40px;
    border-radius: 9px;
}

/* SECTION */

.section-heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    margin-bottom: 17px;
}

.section-heading span {
    color: #2d607e;
    font-size: 12px;
    font-weight: 800;
    letter-spacing: 1.5px;
}

.section-heading h2 {
    margin: 5px 0 0;
    color: #172033;
    font-size: 21px;
    font-weight: 800;
}

.exam-counter {
    padding: 7px 11px;
    border-radius: 50px;
    background: #eaf4f8;
    color: #2d607e;
    font-weight: 700;
}

/* EXAM CARD */

.exam-card {
    height: 100%;
    overflow: hidden;
    border: 1px solid #e5e7eb;
    border-radius: 15px;
    background: white;
    box-shadow: 0 7px 20px rgba(15, 23, 42, 0.05);
    transition:
        transform 0.25s ease,
        box-shadow 0.25s ease;
}

.exam-card:hover {
    transform: translateY(-3px);
    box-shadow: 0 14px 28px rgba(15, 23, 42, 0.09);
}

.exam-card-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 14px 15px 0;
}

.exam-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 44px;
    height: 44px;
    border-radius: 12px;
    background: #eaf4f8;
    color: #2d607e;
    font-size: 21px;
}

.status-badge {
    padding: 5px 9px;
    border-radius: 50px;
    background: #e9f8ef;
    color: #198754;
    font-size: 11px;
    font-weight: 700;
}

.exam-body {
    padding: 14px 15px;
}

.exam-type {
    margin-bottom: 5px;
    color: #64748b;
    font-size: 10px;
    font-weight: 700;
    text-transform: uppercase;
}

.exam-body h3 {
    min-height: 44px;
    margin: 0 0 7px;
    color: #172033;
    font-size: 17px;
    font-weight: 800;
    line-height: 1.35;
}

.description {
    min-height: 36px;
    margin-bottom: 13px;
    color: #64748b;
    font-size: 12px;
    line-height: 1.5;

    display: -webkit-box;
    -webkit-line-clamp:2;
    -webkit-box-orient: vertical;
    overflow: hidden;
}

.exam-info {
    display: grid;
    gap: 7px;
}

.info-item {
    display: flex;
    align-items: center;
    gap: 7px;
    color: #64748b;
    font-size: 12px;
}

.info-item i {
    width: 20px;
    color: #2d607e;
}

.info-item strong {
    color: #334155;
}

/* FOOTER */

.exam-footer {
    display: flex;
    flex-direction: column;
    gap: 7px;
    padding: 0 15px 15px;
}

.btn-doc {
    width: 100%;
    min-height: 37px;
    border: 1.5px solid #2d607e;
    border-radius: 9px;
    background: transparent;
    color: #2d607e;
    font-weight: 700;
    transition: 0.2s ease;
}

.btn-doc:hover:not(:disabled) {
    background: #2d607e;
    color: white;
    transform: translateY(-1px);
}

.btn-doc:disabled {
    cursor: not-allowed;
    opacity: 0.7;
}

.btn-start {
    width: 100%;
    min-height: 39px;
    border: 0;
    border-radius: 9px;
    background: #2d607e;
    color: white;
    font-weight: 700;
    transition: 0.2s ease;
}

.btn-start:hover:not(:disabled) {
    background: #234d68;
    transform: translateY(-1px);
}

.btn-start:disabled {
    cursor: not-allowed;
    opacity: 0.7;
}

/* EMPTY */

.empty-state {
    padding: 70px 20px;
    text-align: center;
    border: 1px dashed #cbd5e1;
    border-radius: 20px;
    background: white;
}

.empty-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 80px;
    height: 80px;
    margin: 0 auto 20px;
    border-radius: 50%;
    background: #eaf4f8;
    color: #2d607e;
    font-size: 32px;
}

.empty-state h3 {
    margin-bottom: 8px;
    color: #1e293b;
    font-weight: 800;
}

.empty-state p {
    margin: 0;
    color: #64748b;
}

/* LOADING */

.loading-state {
    padding: 70px 20px;
    text-align: center;
}

.loading-state .spinner-border {
    width: 3rem;
    height: 3rem;
    color: #2d607e;
}

.loading-state p {
    margin-top: 15px;
    color: #64748b;
}

/* RESPONSIVE */

/* ======================================================
   VISUALIZADOR DO DOCUMENTO DO EXAME
   ====================================================== */
.doc-overlay {
    position: fixed;
    inset: 0;
    background: rgba(15, 23, 42, 0.78);
    z-index: 1080;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 20px;
}

.doc-viewer {
    width: min(1000px, 100%);
    height: min(92vh, 1100px);
    background: #fff;
    border-radius: 14px;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.35);
}

.doc-viewer-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 12px 16px;
    background: #172033;
    color: #fff;
}

.doc-viewer-title {
    font-weight: 600;
    font-size: 14px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.doc-viewer-actions {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-shrink: 0;
}

.doc-viewer-download {
    display: inline-flex;
    align-items: center;
    padding: 7px 14px;
    border-radius: 8px;
    background: #2d607e;
    color: #fff;
    font-size: 13px;
    font-weight: 600;
    text-decoration: none;
}

.doc-viewer-download:hover {
    background: #234d68;
    color: #fff;
}

.doc-viewer-close {
    border: 0;
    background: rgba(255, 255, 255, 0.14);
    color: #fff;
    border-radius: 8px;
    padding: 7px 14px;
    font-size: 13px;
    cursor: pointer;
    flex-shrink: 0;
}

.doc-viewer-close:hover {
    background: rgba(255, 255, 255, 0.26);
}

.doc-frame {
    border: 0;
    width: 100%;
    flex: 1;
    background: #525659;
}

@media (max-width: 768px) {
    .client-exams-page {
        padding: 0;
    }

    .client-exams-content {
        padding: 18px;
    }

    .page-header {
        padding: 19px;
    }

    .page-header h1 {
        font-size: 27px;
    }

    .header-icon {
        display: none;
    }

    .filter-card {
        align-items: flex-start;
    }

    .section-heading {
        align-items: flex-start;
        flex-direction: column;
    }
}
</style>


