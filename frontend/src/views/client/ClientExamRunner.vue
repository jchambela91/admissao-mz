<template>

    <div class="exam-page">

        <!-- ================================================= -->
        <!-- LOADING -->
        <!-- ================================================= -->

        <div
            v-if="loading"
            class="text-center py-5"
        >

            <div
                class="spinner-border text-primary mb-3"
            ></div>

            <p class="text-muted mb-0">
                A preparar o exame...
            </p>

        </div>


        <!-- ================================================= -->
        <!-- ERROR -->
        <!-- ================================================= -->

        <div
            v-else-if="error"
            class="container py-5"
        >

            <div class="alert alert-danger shadow-sm">

                <div class="d-flex gap-3">

                    <i
                        class="bi bi-exclamation-triangle-fill fs-4"
                    ></i>

                    <div>

                        <h5 class="fw-bold">
                            Não foi possível carregar o exame
                        </h5>

                        <p class="mb-3">
                            {{ error }}
                        </p>

                        <button
                            class="btn btn-outline-danger"
                            @click="goBack"
                        >
                            <i class="bi bi-arrow-left me-1"></i>
                            Voltar
                        </button>

                    </div>

                </div>

            </div>

        </div>


        <!-- ================================================= -->
        <!-- EXAME -->
        <!-- ================================================= -->

        <template v-else-if="attempt && questions.length">

            <!-- ============================================= -->
            <!-- HEADER FIXO -->
            <!-- ============================================= -->

            <div class="exam-header">

                <div class="container-fluid px-3 px-lg-4">

                    <div
                        class="d-flex flex-column flex-lg-row justify-content-between align-items-lg-center gap-2"
                    >

                        <div class="min-w-0">

                            <div class="small opacity-75">

                                <i class="bi bi-mortarboard me-1"></i>

                                {{ attempt.exam?.subject?.name }}
                                ·
                                {{ attempt.exam?.university?.name }}

                            </div>

                            <h5 class="fw-bold mb-0 text-truncate">

                                {{ attempt.exam?.title }}

                            </h5>

                        </div>


                        <div
                            class="d-flex align-items-center gap-3 flex-wrap"
                        >

                            <!-- PROGRESSO -->
                            <div class="header-progress">

                                <div class="small opacity-75">
                                    Respondidas
                                </div>

                                <div class="fw-bold">

                                    {{ answeredCount }}
                                    /
                                    {{ questions.length }}

                                </div>

                            </div>


                            <!-- TEMPORIZADOR -->
                            <div
                                class="timer-box"
                                :class="{
                                    'timer-warning':
                                        remainingSeconds <= 300,

                                    'timer-danger':
                                        remainingSeconds <= 60
                                }"
                            >

                                <div class="small">
                                    Tempo restante
                                </div>

                                <div class="timer-value">

                                    <i
                                        class="bi bi-clock-fill me-1"
                                    ></i>

                                    {{ formattedTime }}

                                </div>

                            </div>

                        </div>

                    </div>

                </div>

            </div>


            <!-- ============================================= -->
            <!-- CONTEÚDO -->
            <!-- ============================================= -->

            <div class="container-fluid px-3 px-lg-4 py-4">

                <div class="row g-4">

                    <!-- ======================== -->
                    <!-- FOLHA DE RESPOSTAS       -->
                    <!-- ======================== -->

                    <div class="col-12 col-xl-3 order-2 order-xl-1">

                        <div
                            class="card border-0 shadow-sm sticky-lg-top"
                            style="top: 96px;"
                        >

                            <div class="card-body">

                                <h6 class="fw-bold mb-1">

                                    <i
                                        class="bi bi-grid-3x3-gap me-1"
                                    ></i>

                                    Folha de respostas

                                </h6>

                                <p class="small text-muted mb-3">

                                    Clique num número para saltar
                                    à questão.

                                </p>


                                <div class="question-grid">

                                    <button
                                        v-for="(
                                            question,
                                            index
                                        ) in questions"
                                        :key="question.id"
                                        type="button"
                                        class="question-number"
                                        :class="{
                                            answered:
                                                isQuestionAnswered(
                                                    question.id
                                                )
                                        }"
                                        :title="
                                            'Questão ' +
                                            question.question_number
                                        "
                                        @click="
                                            goToQuestion(index)
                                        "
                                    >

                                        {{ question.question_number }}

                                    </button>

                                </div>


                                <hr class="my-3">


                                <div class="small text-muted">

                                    <div
                                        class="d-flex align-items-center gap-2 mb-1"
                                    >
                                        <span
                                            class="legend answered"
                                        ></span>
                                        Respondida
                                    </div>

                                    <div
                                        class="d-flex align-items-center gap-2"
                                    >
                                        <span class="legend"></span>
                                        Por responder
                                    </div>

                                </div>

                            </div>

                        </div>

                    </div>


                    <!-- ======================== -->
                    <!-- QUESTÕES (EXAME TODO)    -->
                    <!-- ======================== -->

                    <div class="col-12 col-xl-9 order-1 order-xl-2">

                        <div class="d-flex flex-column gap-3">

                            <div
                                v-for="(
                                    question,
                                    index
                                ) in questions"
                                :id="`question-${index}`"
                                :key="question.id"
                                class="card border-0 shadow-sm question-card"
                            >

                                <div class="card-body p-3 p-lg-4">

                                    <!-- CABEÇALHO DA QUESTÃO -->

                                    <div
                                        class="d-flex justify-content-between align-items-start gap-3 mb-3"
                                    >

                                        <div
                                            class="question-badge"
                                        >

                                            {{ question.question_number }}

                                        </div>

                                        <span
                                            class="badge text-bg-light border ms-auto flex-shrink-0"
                                        >
                                            {{ question.marks }}
                                            valor(es)
                                        </span>

                                    </div>


                                    <!-- TÓPICO -->

                                    <div
                                        v-if="question.question?.topic"
                                        class="small text-muted mb-2"
                                    >

                                        <i
                                            class="bi bi-bookmark me-1"
                                        ></i>

                                        {{
                                            question.question.topic
                                                .name
                                        }}

                                    </div>


                                    <!-- ENUNCIADO -->

                                    <p class="question-statement">

                                        {{
                                            question.question
                                                ?.statement
                                        }}

                                    </p>


                                    <!-- IMAGEM -->

                                    <div
                                        v-if="question.question?.image"
                                        class="mb-3 text-center"
                                    >

                                        <img
                                            :src="
                                                getImageUrl(
                                                    question.question
                                                        .image
                                                )
                                            "
                                            class="img-fluid rounded"
                                            alt="Imagem da questão"
                                        >

                                    </div>


                                    <!-- ALTERNATIVAS (CHECKBOX) -->

                                    <div class="options-list">

                                        <label
                                            v-for="option in question
                                                .question?.options"
                                            :key="option.id"
                                            class="option-row"
                                            :class="{
                                                selected:
                                                    selectedFor(
                                                        question
                                                    ) ===
                                                    option.id
                                            }"
                                        >

                                            <input
                                                type="checkbox"
                                                class="option-checkbox"
                                                :checked="
                                                    selectedFor(
                                                        question
                                                    ) ===
                                                    option.id
                                                "
                                                @change="
                                                    selectOption(
                                                        question,
                                                        option
                                                    )
                                                "
                                            >


                                            <span
                                                class="option-letter"
                                            >
                                                {{
                                                    option.option_letter
                                                }}
                                            </span>


                                            <span
                                                class="option-text"
                                            >
                                                {{
                                                    option.option_text
                                                }}
                                            </span>

                                        </label>

                                    </div>

                                </div>

                            </div>

                        </div>


                        <!-- ======================== -->
                        <!-- SUBMISSÃO FINAL          -->
                        <!-- ======================== -->

                        <div
                            class="card border-0 shadow-sm submit-card mt-4"
                        >

                            <div
                                class="card-body d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3"
                            >

                                <div>

                                    <h5 class="fw-bold mb-1">

                                        Pronto para submeter?

                                    </h5>

                                    <div class="small text-muted">

                                        Verifique as suas respostas
                                        na folha ao lado.

                                        <template
                                            v-if="
                                                unansweredCount > 0
                                            "
                                        >

                                            <strong
                                                class="text-warning"
                                            >

                                                Tem
                                                {{
                                                    unansweredCount
                                                }}
                                                questão(ões) por
                                                responder.

                                            </strong>

                                        </template>

                                    </div>

                                </div>


                                <button
                                    type="button"
                                    class="btn btn-success btn-lg px-4"
                                    :disabled="
                                        submitting || saving
                                    "
                                    @click="confirmSubmit"
                                >

                                    <span
                                        v-if="submitting"
                                        class="spinner-border spinner-border-sm me-2"
                                    ></span>

                                    <i
                                        v-else
                                        class="bi bi-send-check me-2"
                                    ></i>

                                    Submeter exame

                                </button>

                            </div>

                        </div>

                    </div>

                </div>

            </div>


            <!-- ============================================= -->
            <!-- ESTADO DE GUARDA (FLUTUANTE)                  -->
            <!-- ============================================= -->

            <div
                v-if="saving || saveError"
                class="save-toast"
                :class="{ 'save-toast-error': saveError }"
            >

                <span
                    v-if="saving"
                    class="spinner-border spinner-border-sm me-2"
                ></span>

                <i
                    v-else
                    class="bi bi-exclamation-circle me-2"
                ></i>

                {{ saveError || "A guardar resposta..." }}

            </div>

        </template>


        <!-- ================================================= -->
        <!-- NO QUESTIONS -->
        <!-- ================================================= -->

        <div
            v-else
            class="container py-5"
        >

            <div class="card border-0 shadow-sm">

                <div class="card-body text-center py-5">

                    <i
                        class="bi bi-question-circle fs-1 text-muted"
                    ></i>

                    <h4 class="fw-bold mt-3">
                        Nenhuma questão encontrada
                    </h4>

                    <p class="text-muted">
                        Este exame ainda não possui questões
                        disponíveis.
                    </p>

                    <button
                        class="btn btn-outline-primary"
                        @click="goBack"
                    >
                        Voltar
                    </button>

                </div>

            </div>

        </div>

    </div>

</template>


<script setup>

import {
    ref,
    computed,
    onMounted,
    onBeforeUnmount
} from "vue";

import {
    useRoute,
    useRouter
} from "vue-router";

import api from "../../services/api.js";


const route =
    useRoute();

const router =
    useRouter();


// ======================================================
// STATE
// ======================================================

const attempt =
    ref(null);

const questions =
    ref([]);

const answers =
    ref({});

const remainingSeconds =
    ref(0);

const loading =
    ref(true);

const error =
    ref("");

const saving =
    ref(false);

const saveError =
    ref("");

const submitting =
    ref(false);

const submitted =
    ref(false);

let timerInterval =
    null;


// ======================================================
// ATTEMPT ID
// ======================================================

const attemptId =
    route.params.attemptId;


// ======================================================
// DERIVED
// ======================================================

const answeredCount =
    computed(() => {

        return Object.values(
            answers.value
        ).filter(
            answer =>
                answer?.selected_option_id
        ).length;

    });


const unansweredCount =
    computed(() => {

        return (
            questions.value.length -
            answeredCount.value
        );

    });


const selectedFor =
    (question) => {

        return (
            answers.value[question.id]
                ?.selected_option_id || null
        );

    };


const formattedTime =
    computed(() => {

        const total =
            Math.max(
                remainingSeconds.value,
                0
            );

        const hours =
            Math.floor(total / 3600);

        const minutes =
            Math.floor((total % 3600) / 60);

        const seconds =
            total % 60;

        const parts =
            hours > 0
                ? [hours, minutes, seconds]
                : [minutes, seconds];

        return parts
            .map(
                value =>
                    String(value).padStart(2, "0")
            )
            .join(":");

    });


// ======================================================
// LOAD
// ======================================================

const loadAttempt =
    async () => {

        const response =
            await api.get(
                `/exam-attempts/${attemptId}`
            );

        attempt.value =
            response.data?.attempt ||
            response.data?.data ||
            response.data;

    };


const loadQuestions =
    async () => {

        const response =
            await api.get(
                `/exam-attempts/${attemptId}/questions`
            );

        const data =
            response.data;

        questions.value =
            Array.isArray(data)
                ? data
                : data?.questions || [];

    };


const loadAnswers =
    async () => {

        const response =
            await api.get(
                `/student-answers/${attemptId}`
            );

        const data =
            response.data;

        const list =
            Array.isArray(data)
                ? data
                : data?.answers || [];

        const mapped = {};

        list.forEach(
            answer => {

                mapped[
                    answer.exam_question_id
                ] = answer;

            }
        );

        answers.value =
            mapped;

    };


// ======================================================
// TIMER
// ======================================================

const calculateRemainingTime =
    () => {

        if (!attempt.value?.expires_at) {

            remainingSeconds.value = 0;
            return;

        }

        const expiresAt =
            new Date(
                attempt.value.expires_at
            ).getTime();

        remainingSeconds.value =
            Math.max(
                Math.floor(
                    (expiresAt - Date.now()) / 1000
                ),
                0
            );

        if (
            remainingSeconds.value <= 0
        ) {

            autoSubmit();

        }

    };


const startTimer =
    () => {

        calculateRemainingTime();

        if (timerInterval) {
            clearInterval(timerInterval);
        }

        timerInterval =
            setInterval(
                calculateRemainingTime,
                1000
            );

    };


const stopTimer =
    () => {

        if (timerInterval) {

            clearInterval(timerInterval);
            timerInterval = null;

        }

    };


// ======================================================
// SELECT OPTION (checkbox — escolha única)
// ======================================================

const selectOption =
    async (question, option) => {

        if (
            submitting.value ||
            submitted.value
        ) {

            return;

        }


        if (!question?.id) {
            return;
        }


        /* Interface imediata */
        answers.value = {

            ...answers.value,

            [question.id]: {

                ...(answers.value[question.id] || {}),

                exam_question_id:
                    question.id,

                selected_option_id:
                    option.id

            }

        };


        /* Guardado em segundo plano */
        saving.value = true;
        saveError.value = "";


        try {

            await api.post(
                `/student-answers/${attemptId}/answer`,
                {
                    exam_question_id:
                        question.id,

                    selected_option_id:
                        option.id
                }
            );

        } catch (err) {

            console.error(err);

            saveError.value =
                err.response?.data?.message ||
                "Não foi possível guardar a resposta.";

            setTimeout(
                () => { saveError.value = ""; },
                4000
            );

        } finally {

            saving.value = false;

        }

    };


const isQuestionAnswered =
    (questionId) => {

        return Boolean(
            answers.value[questionId]
                ?.selected_option_id
        );

    };


// ======================================================
// NAVEGAÇÃO
// ======================================================

const goToQuestion =
    (index) => {

        const element =
            document.getElementById(
                `question-${index}`
            );

        if (element) {

            element.scrollIntoView({
                behavior: "smooth",
                block: "start"
            });

        }

    };


// ======================================================
// SUBMISSÃO
// ======================================================

const confirmSubmit =
    () => {

        if (
            submitting.value ||
            submitted.value
        ) {

            return;

        }


        const unanswered =
            unansweredCount.value;


        const message =
            unanswered > 0

                ? `Ainda existem ${unanswered} questão(ões) sem resposta. Deseja realmente submeter o exame?`

                : "Deseja realmente submeter o exame?";


        if (window.confirm(message)) {

            submitExam(false);

        }

    };


const autoSubmit =
    async () => {

        if (
            submitting.value ||
            submitted.value
        ) {

            return;

        }

        stopTimer();

        try {

            await submitExam(true);

        } catch (err) {

            console.error(err);

        }

    };


const submitExam =
    async (automatic = false) => {

        if (submitted.value) {
            return;
        }

        submitting.value = true;


        try {

            await api.post(
                `/student-answers/${attemptId}/submit`
            );

            submitted.value = true;

            stopTimer();

            router.replace({

                name:
                    "ClientExamResult",

                params: {
                    attemptId: attemptId
                },

                query: {
                    automatic:
                        automatic ? "1" : "0"
                }

            });

        } catch (err) {

            console.error(err);

            error.value =
                err.response?.data?.message ||
                "Não foi possível submeter o exame.";

            throw err;

        } finally {

            submitting.value = false;

        }

    };


// ======================================================
// HELPERS
// ======================================================

const getImageUrl =
    (image) => {

        if (!image) {
            return "";
        }

        if (
            image.startsWith("http://") ||
            image.startsWith("https://")
        ) {

            return image;

        }

        const uploadUrl =
            import.meta.env.VITE_UPLOAD_URL ||
            "http://localhost:3000/uploads";

        return `${uploadUrl}/${image}`;

    };


const goBack =
    () => {

        if (
            window.confirm(
                "Se sair agora, a tentativa continuará ativa. Deseja sair?"
            )
        ) {

            router.back();

        }

    };


// ======================================================
// INITIALIZE
// ======================================================

const initialize =
    async () => {

        loading.value = true;
        error.value = "";


        try {

            await loadAttempt();

            await loadQuestions();

            await loadAnswers();


            if (
                attempt.value?.status !==
                "in_progress"
            ) {

                router.replace({

                    name:
                        "ClientExamResult",

                    params: {
                        attemptId: attemptId
                    }

                });

                return;

            }


            startTimer();

        } catch (err) {

            console.error(err);

            error.value =
                err.response?.data?.message ||
                "Não foi possível preparar o exame.";

        } finally {

            loading.value = false;

        }

    };


// ======================================================
// LIFECYCLE
// ======================================================

onMounted(initialize);

onBeforeUnmount(stopTimer);

</script>


<style scoped>

/* ===================================================== */
/* PÁGINA                                                 */
/* ===================================================== */

.exam-page {

    background:
        linear-gradient(180deg, #eef4ff 0%, #f8f9fb 320px);

    min-height: 100vh;

}


/* ===================================================== */
/* HEADER                                                 */
/* ===================================================== */

.exam-header {

    position: sticky;

    top: 0;

    z-index: 1030;

    background:
        linear-gradient(135deg, #1d3557 0%, #2a5298 100%);

    color: #ffffff;

    padding: 14px 0;

    box-shadow:
        0 4px 18px rgba(29, 53, 87, 0.25);

}


.min-w-0 {

    min-width: 0;

}


.header-progress {

    text-align: center;

    padding: 6px 14px;

    border-radius: 10px;

    background: rgba(255, 255, 255, 0.14);

}


.timer-box {

    min-width: 150px;

    padding: 6px 14px;

    border-radius: 10px;

    background: rgba(255, 255, 255, 0.14);

    text-align: center;

}


.timer-value {

    font-size: 1.35rem;

    font-weight: 700;

    letter-spacing: 1px;

}


.timer-warning {

    background: #ffe8a1;

    color: #7a5d00;

}


.timer-danger {

    background: #ffc9c9;

    color: #842029;

    animation: timerPulse 1s infinite;

}


@keyframes timerPulse {

    50% {
        opacity: 0.65;
    }

}


/* ===================================================== */
/* QUESTÕES                                               */
/* ===================================================== */

.question-card {

    scroll-margin-top: 110px;

    border-radius: 14px;

    transition: box-shadow 0.2s ease;

}


.question-card:hover {

    box-shadow:
        0 8px 24px rgba(29, 53, 87, 0.10) !important;

}


.question-badge {

    min-width: 42px;

    height: 42px;

    padding: 0 6px;

    display: flex;

    align-items: center;

    justify-content: center;

    border-radius: 10px;

    background: #1d3557;

    color: #ffffff;

    font-weight: 700;

    font-size: 1.05rem;

}


.question-statement {

    white-space: pre-line;

    line-height: 1.65;

    font-size: 1.02rem;

    margin-bottom: 16px;

}


/* ===================================================== */
/* ALTERNATIVAS (CHECKBOX)                                */
/* ===================================================== */

.options-list {

    display: flex;

    flex-direction: column;

    gap: 10px;

}


.option-row {

    display: flex;

    align-items: flex-start;

    gap: 12px;

    padding: 13px 15px;

    border: 1.5px solid #dee2e6;

    border-radius: 12px;

    background: #ffffff;

    cursor: pointer;

    transition: all 0.15s ease;

    margin-bottom: 0;

}


.option-row:hover {

    border-color: #86b7fe;

    background: #f8fbff;

    transform: translateY(-1px);

}


.option-row.selected {

    border-color: #1d3557;

    background: #eaf1fb;

    box-shadow: 0 2px 10px rgba(29, 53, 87, 0.10);

}


.option-checkbox {

    width: 20px;

    height: 20px;

    margin-top: 2px;

    accent-color: #1d3557;

    cursor: pointer;

    flex-shrink: 0;

}


.option-letter {

    min-width: 32px;

    height: 32px;

    display: flex;

    align-items: center;

    justify-content: center;

    border-radius: 8px;

    background: #f1f3f5;

    font-weight: 700;

    flex-shrink: 0;

    transition: all 0.15s ease;

}


.option-row.selected .option-letter {

    background: #1d3557;

    color: #ffffff;

}


.option-text {

    flex: 1;

    color: #212529;

    line-height: 1.5;

}


/* ===================================================== */
/* FOLHA DE RESPOSTAS                                     */
/* ===================================================== */

.question-grid {

    display: grid;

    grid-template-columns: repeat(5, 1fr);

    gap: 7px;

}


.question-number {

    aspect-ratio: 1;

    border: 1px solid #dee2e6;

    border-radius: 8px;

    background: #ffffff;

    font-weight: 600;

    font-size: 0.85rem;

    transition: all 0.15s ease;

}


.question-number:hover {

    border-color: #1d3557;

    transform: translateY(-1px);

}


.question-number.answered {

    background: #d1e7dd;

    border-color: #198754;

    color: #146c43;

}


.legend {

    width: 14px;

    height: 14px;

    border: 1px solid #dee2e6;

    border-radius: 4px;

    display: inline-block;

    background: #ffffff;

}


.legend.answered {

    background: #198754;

    border-color: #198754;

}


/* ===================================================== */
/* SUBMISSÃO + TOAST                                      */
/* ===================================================== */

.submit-card {

    border-radius: 14px;

    border-left: 5px solid #198754;

}


.save-toast {

    position: fixed;

    bottom: 22px;

    right: 22px;

    z-index: 1080;

    background: #1d3557;

    color: #ffffff;

    padding: 12px 18px;

    border-radius: 12px;

    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.25);

    font-size: 0.92rem;

}


.save-toast-error {

    background: #b02a37;

}

</style>
