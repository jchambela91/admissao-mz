<script setup>
import { ref, computed, onMounted } from "vue";
import { useRoute, useRouter } from "vue-router";
import api from "../services/api.js";

const route = useRoute();
const router = useRouter();

const examId = route.params.id;

// =====================================================
// ESTADO
// =====================================================

const exam = ref(null);
const questions = ref([]);
const examQuestions = ref([]);
const answerQuestions = ref([]);
const answerValues = ref({});

const loading = ref(false);
const loadingQuestions = ref(false);
const saving = ref(false);
const validatingPublication = ref(false);

const importExamFile = ref(null);
const importAnswerFile = ref(null);
const importing = ref(false);
const importReport = ref(null);

const error = ref("");
const success = ref("");

const search = ref("");
const selectedQuestionId = ref("");
const newQuestionMarks = ref(1);

// =====================================================
// COMPUTED
// =====================================================

const assignedQuestionIds = computed(() => {
    return examQuestions.value.map((item) =>
        Number(item.question_id)
    );
});

const availableQuestions = computed(() => {
    const term = search.value.trim().toLowerCase();

    return questions.value.filter((question) => {
        const alreadyAdded = assignedQuestionIds.value.includes(
            Number(question.id)
        );

        if (alreadyAdded) {
            return false;
        }

        if (!term) {
            return true;
        }

        const statement =
            question.statement?.toLowerCase() || "";

        const topic =
            question.topic?.name?.toLowerCase() || "";

        const subject =
            question.topic?.subject?.name?.toLowerCase() || "";

        return (
            statement.includes(term) ||
            topic.includes(term) ||
            subject.includes(term)
        );
    });
});

const totalMarks = computed(() => {
    return examQuestions.value.reduce((total, item) => {
        return total + Number(item.marks || 0);
    }, 0);
});

const completedAnswers = computed(() =>
    answerQuestions.value.filter((question) => answerValues.value[question.question_number]).length
);

// =====================================================
// AUXILIARES
// =====================================================

const getQuestionFromItem = (item) => {
    if (item.question) {
        return item.question;
    }

    return questions.value.find(
        (question) =>
            Number(question.id) === Number(item.question_id)
    );
};

const getQuestionStatement = (item) => {
    const question = getQuestionFromItem(item);

    return (
        question?.statement ||
        `Questão #${item.question_id}`
    );
};

const getQuestionTopic = (item) => {
    const question = getQuestionFromItem(item);

    return (
        question?.topic?.name ||
        "Tópico não definido"
    );
};

const getQuestionType = (item) => {
    const question = getQuestionFromItem(item);

    if (question?.type === "true_false") {
        return "Verdadeiro / Falso";
    }

    return "Escolha múltipla";
};

const truncate = (text, length = 150) => {
    if (!text) return "";

    if (text.length <= length) {
        return text;
    }

    return `${text.substring(0, length)}...`;
};

const clearMessages = () => {
    error.value = "";
    success.value = "";
};

// =====================================================
// CARREGAR EXAME
// =====================================================

const loadExam = async () => {
    try {
        const response = await api.get(`/exams/${examId}`);

        exam.value =
            response.data.exam ||
            response.data.data ||
            response.data;
    } catch (err) {
        console.error("Erro ao carregar exame:", err);

        error.value =
            err.response?.data?.message ||
            "Não foi possível carregar o exame.";
    }
};

// =====================================================
// CARREGAR QUESTÕES DISPONÍVEIS
// =====================================================

const loadQuestions = async () => {
    loadingQuestions.value = true;

    try {
        const response = await api.get("/questions");

        questions.value =
            response.data.questions ||
            response.data.data ||
            [];
    } catch (err) {
        console.error("Erro ao carregar questões:", err);

        error.value =
            err.response?.data?.message ||
            "Não foi possível carregar as questões.";
    } finally {
        loadingQuestions.value = false;
    }
};

// =====================================================
// CARREGAR QUESTÕES DO EXAME
// =====================================================

const loadExamQuestions = async () => {
    try {
        const response = await api.get(
            `/exam-questions/exam/${examId}`
        );

        examQuestions.value =
            response.data.examQuestions ||
            response.data.questions ||
            response.data.data ||
            [];

        examQuestions.value.sort(
            (a, b) =>
                Number(a.question_number || 0) -
                Number(b.question_number || 0)
        );
    } catch (err) {
        console.error(
            "Erro ao carregar questões do exame:",
            err
        );

        error.value =
            err.response?.data?.message ||
            "Não foi possível carregar as questões do exame.";
    }
};

const loadAnswerQuestions = async () => {
    try {
        const response = await api.get(`/extraction/exams/${examId}/questions`);
        answerQuestions.value = response.data.questions || [];
        answerValues.value = Object.fromEntries(
            answerQuestions.value.map((question) => {
                const correct = question.options?.find((option) => option.is_correct === true);
                return [question.question_number, correct?.option_letter || ""];
            })
        );
    } catch (err) {
        // Exames montados manualmente podem não ter questões extraídas.
        answerQuestions.value = [];
        answerValues.value = {};
    }
};

const validateAnswersAndPublish = async () => {
    clearMessages();
    if (!answerQuestions.value.length) {
        error.value = "Este exame ainda não tem questões extraídas para validar.";
        return;
    }
    if (completedAnswers.value !== answerQuestions.value.length) {
        error.value = "Preencha a resposta de todas as questões antes de publicar.";
        return;
    }

    validatingPublication.value = true;
    try {
        const answers = Object.fromEntries(
            answerQuestions.value.map((question) => [
                String(question.question_number),
                answerValues.value[question.question_number]
            ])
        );
        const response = await api.post(
            `/exams/${examId}/validate-publish`,
            { answers }
        );
        success.value = response.data.message || "Exame publicado com sucesso.";
        await loadAll();
    } catch (err) {
        error.value = err.response?.data?.message || "Não foi possível validar e publicar o exame.";
    } finally {
        validatingPublication.value = false;
    }
};

// =====================================================
// ENUNCIADO + GABARITO NUM SÓ PASSO
// =====================================================

const onImportExamFile = (event) => {
    importExamFile.value = event.target.files?.[0] || null;
};

const onImportAnswerFile = (event) => {
    importAnswerFile.value = event.target.files?.[0] || null;
};

const resetImportInputs = () => {
    ["import-exam-file", "import-answer-file"].forEach((id) => {
        const input = document.getElementById(id);

        if (input) input.value = "";
    });

    importExamFile.value = null;
    importAnswerFile.value = null;
};

const importWithAnswers = async () => {
    clearMessages();
    importReport.value = null;

    if (!importExamFile.value && !importAnswerFile.value) {
        error.value = "Selecione o enunciado e o gabarito para carregar.";
        return;
    }

    importing.value = true;

    try {
        const form = new FormData();

        if (importExamFile.value) {
            form.append("exam", importExamFile.value);
        }

        if (importAnswerFile.value) {
            form.append("answer_key", importAnswerFile.value);
        }

        const response = await api.post(
            `/exams/${examId}/import-with-answers`,
            form,
            { timeout: 240000 }
        );

        importReport.value = response.data.report || null;
        success.value = response.data.message || "Exame processado.";

        resetImportInputs();

        await loadAll();
    } catch (err) {
        error.value =
            err.response?.data?.message ||
            "Não foi possível processar os ficheiros enviados.";
    } finally {
        importing.value = false;
    }
};

// =====================================================
// CARREGAR TUDO
// =====================================================

const loadAll = async () => {
    loading.value = true;
    clearMessages();

    try {
        await Promise.all([
            loadExam(),
            loadQuestions(),
            loadExamQuestions(),
            loadAnswerQuestions()
        ]);
    } finally {
        loading.value = false;
    }
};

// =====================================================
// ADICIONAR QUESTÃO
// =====================================================

const addQuestion = async () => {
    clearMessages();

    if (!selectedQuestionId.value) {
        error.value = "Selecione uma questão.";
        return;
    }

    const marks = Number(newQuestionMarks.value);

    if (!marks || marks <= 0) {
        error.value =
            "A cotação da questão deve ser superior a zero.";
        return;
    }

    saving.value = true;

    try {
        const nextNumber =
            examQuestions.value.length + 1;

        const payload = {
            exam_id: Number(examId),
            question_id: Number(selectedQuestionId.value),
            question_number: nextNumber,
            marks
        };

        const response = await api.post(
            "/exam-questions",
            payload
        );

        const created =
            response.data.examQuestion ||
            response.data.data ||
            response.data;

        if (created && created.id) {
            examQuestions.value.push(created);
        } else {
            await loadExamQuestions();
        }

        selectedQuestionId.value = "";
        newQuestionMarks.value = 1;

        await loadExam();

        success.value =
            response.data?.message ||
            "Questão adicionada ao exame com sucesso.";

        setTimeout(() => {
            success.value = "";
        }, 3000);
    } catch (err) {
        console.error(
            "Erro ao adicionar questão:",
            err
        );

        error.value =
            err.response?.data?.message ||
            "Não foi possível adicionar a questão.";
    } finally {
        saving.value = false;
    }
};

// =====================================================
// ATUALIZAR COTAÇÃO
// =====================================================

const updateMarks = async (item) => {
    const marks = Number(item.marks);

    if (!marks || marks <= 0) {
        error.value =
            "A cotação deve ser superior a zero.";

        await loadExamQuestions();

        return;
    }

    clearMessages();

    try {
        await api.put(
            `/exam-questions/${item.id}`,
            {
                question_number: Number(item.question_number),
                marks
            }
        );

        await loadExam();

        success.value =
            "Cotação atualizada com sucesso.";

        setTimeout(() => {
            success.value = "";
        }, 2500);
    } catch (err) {
        console.error(
            "Erro ao atualizar cotação:",
            err
        );

        error.value =
            err.response?.data?.message ||
            "Não foi possível atualizar a cotação.";

        await loadExamQuestions();
    }
};

// =====================================================
// REMOVER QUESTÃO
// =====================================================

const removeQuestion = async (item) => {
    const statement = getQuestionStatement(item);

    const confirmed = window.confirm(
        `Deseja remover esta questão do exame?\n\n${truncate(statement, 120)}`
    );

    if (!confirmed) {
        return;
    }

    clearMessages();
    saving.value = true;

    try {
        const response = await api.delete(
            `/exam-questions/${item.id}`
        );

        await loadExamQuestions();
        await loadExam();

        success.value =
            response.data?.message ||
            "Questão removida do exame.";

        await saveOrder(false);

        setTimeout(() => {
            success.value = "";
        }, 3000);
    } catch (err) {
        console.error(
            "Erro ao remover questão:",
            err
        );

        error.value =
            err.response?.data?.message ||
            "Não foi possível remover a questão.";
    } finally {
        saving.value = false;
    }
};

// =====================================================
// MOVER QUESTÃO
// =====================================================

const moveQuestion = async (index, direction) => {
    const newIndex = index + direction;

    if (
        newIndex < 0 ||
        newIndex >= examQuestions.value.length
    ) {
        return;
    }

    clearMessages();

    const current =
        examQuestions.value[index];

    const target =
        examQuestions.value[newIndex];

    const currentNumber =
        current.question_number;

    current.question_number =
        target.question_number;

    target.question_number =
        currentNumber;

    examQuestions.value[index] = target;
    examQuestions.value[newIndex] = current;

    await saveOrder();
};

// =====================================================
// GUARDAR ORDEM
// =====================================================

const saveOrder = async (showMessage = true) => {
    if (!examQuestions.value.length) {
        return;
    }

    saving.value = true;

    try {
        for (
            let index = 0;
            index < examQuestions.value.length;
            index++
        ) {
            const item =
                examQuestions.value[index];

            const questionNumber = index + 1;

            item.question_number =
                questionNumber;

            await api.put(
                `/exam-questions/${item.id}`,
                {
                    question_number: questionNumber,
                    marks: Number(item.marks)
                }
            );
        }

        await loadExam();

        if (showMessage) {
            success.value =
                "Ordem das questões atualizada com sucesso.";

            setTimeout(() => {
                success.value = "";
            }, 3000);
        }
    } catch (err) {
        console.error(
            "Erro ao guardar ordem:",
            err
        );

        error.value =
            err.response?.data?.message ||
            "Não foi possível guardar a ordem das questões.";

        await loadExamQuestions();
    } finally {
        saving.value = false;
    }
};

// =====================================================
// VOLTAR
// =====================================================

const goBack = () => {
    router.push({
        name: "Exams"
    });
};

// =====================================================
// INICIALIZAÇÃO
// =====================================================

onMounted(() => {
    loadAll();
});
</script>

<template>
    <div class="exam-questions-page">

    <!-- ========================================= -->
    <!-- LOADING -->
    <!-- ========================================= -->

    <div
        v-if="loading"
        class="loading-page"
    >
        <div class="spinner-border text-primary"></div>

        <p>
            A carregar informações do exame...
        </p>
    </div>

    <template v-else>

        <!-- ========================================= -->
        <!-- CABEÇALHO -->
        <!-- ========================================= -->

        <div class="page-header">

            <div>

                <button
                    type="button"
                    class="back-button"
                    @click="goBack"
                >
                    <i class="bi bi-arrow-left"></i>
                    Voltar aos exames
                </button>

                <div class="eyebrow">
                    <i class="bi bi-list-check"></i>
                    Estrutura do exame
                </div>

                <h1>
                    Questões do exame
                </h1>

                <p v-if="exam">
                    {{ exam.title }}
                </p>

            </div>

            <div class="header-actions">

                <div class="summary-box">
                    <span>Questões</span>
                    <strong>
                        {{ examQuestions.length }}
                    </strong>
                </div>

                <div class="summary-box">
                    <span>Cotação</span>
                    <strong>
                        {{ totalMarks.toFixed(2) }}
                    </strong>
                </div>

            </div>

        </div>

        <!-- ========================================= -->
        <!-- ALERTAS -->
        <!-- ========================================= -->

        <div
            v-if="success"
            class="alert alert-success border-0 shadow-sm"
        >
            <i class="bi bi-check-circle-fill me-2"></i>
            {{ success }}
        </div>

        <div
            v-if="error"
            class="alert alert-danger border-0 shadow-sm"
        >
            <i class="bi bi-exclamation-triangle-fill me-2"></i>
            {{ error }}
        </div>

        <!-- ========================================= -->
        <!-- INFORMAÇÕES DO EXAME -->
        <!-- ========================================= -->

        <div
            v-if="exam"
            class="exam-info-card"
        >

            <div class="exam-main-info">

                <div class="exam-icon">
                    <i class="bi bi-file-earmark-text"></i>
                </div>

                <div>
                    <span class="exam-type">
                        {{
                            exam.exam_type === "admission"
                                ? "Exame de Admissão"
                                : exam.exam_type === "mock"
                                    ? "Simulado"
                                    : "Prática"
                        }}
                    </span>

                    <h2>
                        {{ exam.title }}
                    </h2>

                    <p>
                        {{
                            exam.university?.short_name ||
                            exam.university?.name ||
                            "Universidade"
                        }}

                        <span>•</span>

                        {{
                            exam.subject?.name ||
                            "Disciplina"
                        }}

                        <span>•</span>

                        {{ exam.year }}
                    </p>
                </div>

            </div>

            <div class="exam-info-stats">

                <div>
                    <small>Duração</small>

                    <strong>
                        {{
                            exam.duration_minutes
                                ? `${exam.duration_minutes} min`
                                : "-"
                        }}
                    </strong>
                </div>

                <div>
                    <small>Cotação definida</small>

                    <strong>
                        {{ totalMarks.toFixed(2) }}
                    </strong>
                </div>

                <div>
                    <small>Estado</small>

                    <strong
                        :class="{
                            published:
                                exam.status === 'published'
                        }"
                    >
                        {{
                            exam.status === "published"
                                ? "Publicado"
                                : exam.status === "review"
                                    ? "Em revisão"
                                    : "Rascunho"
                        }}
                    </strong>
                </div>

            </div>

        </div>

        <!-- ========================================= -->
        <!-- CARREGAR ENUNCIADO + GABARITO -->
        <!-- ========================================= -->

        <section class="import-card">
            <div class="import-heading">
                <div>
                    <span class="import-eyebrow">Carregamento automático</span>
                    <h3>Enunciado + gabarito</h3>
                    <p>
                        Envie o PDF do exame de um lado e o PDF do gabarito do outro.
                        O sistema extrai as questões, aplica as respostas, grava e publica.
                    </p>
                </div>
                <span class="import-badge">1 passo</span>
            </div>

            <div class="import-grid">
                <label class="import-field" for="import-exam-file">
                    <span class="import-field-title">
                        <i class="bi bi-file-earmark-text"></i>
                        Enunciado do exame
                    </span>
                    <input
                        id="import-exam-file"
                        type="file"
                        accept=".pdf,application/pdf"
                        :disabled="importing"
                        @change="onImportExamFile"
                    />
                    <small>{{ importExamFile ? importExamFile.name : 'PDF com as questões do exame' }}</small>
                </label>

                <label class="import-field" for="import-answer-file">
                    <span class="import-field-title">
                        <i class="bi bi-check2-square"></i>
                        Gabarito de respostas
                    </span>
                    <input
                        id="import-answer-file"
                        type="file"
                        accept=".pdf,application/pdf"
                        :disabled="importing"
                        @change="onImportAnswerFile"
                    />
                    <small>{{ importAnswerFile ? importAnswerFile.name : 'PDF com as respostas correctas' }}</small>
                </label>
            </div>

            <div class="import-footer">
                <small v-if="importReport" class="import-report">
                    {{ importReport.extraidas }} extraídas ·
                    {{ importReport.respostas }} respostas aplicadas ·
                    {{ importReport.aprovadas }} aprovadas
                    <template v-if="importReport.sem_gabarito">
                        · {{ importReport.sem_gabarito }} sem gabarito
                    </template>
                    · {{ importReport.publicado ? 'publicado' : 'em revisão' }}
                </small>
                <small v-else>
                    Pode enviar só o gabarito para corrigir um exame que já tem questões.
                </small>

                <button
                    type="button"
                    class="btn btn-primary"
                    :disabled="importing"
                    @click="importWithAnswers"
                >
                    <span
                        v-if="importing"
                        class="spinner-border spinner-border-sm me-2"
                    ></span>
                    <i v-else class="bi bi-cloud-arrow-up me-2"></i>
                    {{ importing ? 'A processar...' : 'Carregar, corrigir e publicar' }}
                </button>
            </div>

            <p
                v-if="importReport?.avisos?.length"
                class="import-warning"
            >
                <i class="bi bi-info-circle me-2"></i>
                {{ importReport.avisos.join(' ') }}
            </p>
        </section>

        <!-- GABARITO PARA VALIDAR EXAME EM REVISÃO -->
        <section
            v-if="answerQuestions.length && exam?.status !== 'published'"
            class="answer-review-card"
        >
            <div class="answer-review-heading">
                <div>
                    <span class="answer-review-eyebrow">Validação do gabarito</span>
                    <h3>Respostas do exame</h3>
                    <p>Confira a pergunta e indique a alternativa correta em cada linha.</p>
                </div>
                <span class="answer-progress">
                    {{ completedAnswers }}/{{ answerQuestions.length }} respondidas
                </span>
            </div>

            <div class="answer-question-list">
                <article
                    v-for="question in answerQuestions"
                    :key="question.id"
                    class="answer-question-row"
                >
                    <div class="answer-question-title">
                        <span class="answer-number">{{ question.question_number }}</span>
                        <p>{{ question.statement || 'Enunciado não extraído' }}</p>
                    </div>
                    <label
                        class="answer-input-label"
                        :for="`answer-${question.id}`"
                    >Resposta correta</label>
                    <select
                        :id="`answer-${question.id}`"
                        v-model="answerValues[question.question_number]"
                        class="form-select answer-input"
                        :disabled="question.status === 'approved'"
                    >
                        <option value="">Escolha a resposta</option>
                        <option
                            v-for="option in question.options || []"
                            :key="option.id || option.option_letter"
                            :value="option.option_letter"
                        >
                            {{ option.option_letter }}
                        </option>
                    </select>
                </article>
            </div>

            <div class="answer-review-footer">
                <small>
                    A publicação só avança quando todas as questões estão numeradas e têm uma resposta válida.
                </small>
                <button
                    type="button"
                    class="btn btn-success"
                    :disabled="validatingPublication || completedAnswers !== answerQuestions.length"
                    @click="validateAnswersAndPublish"
                >
                    <span
                        v-if="validatingPublication"
                        class="spinner-border spinner-border-sm me-2"
                    ></span>
                    <i v-else class="bi bi-shield-check me-2"></i>
                    {{ validatingPublication ? 'A validar...' : 'Validar respostas e publicar exame' }}
                </button>
            </div>
        </section>

        <!-- ========================================= -->
        <!-- ADICIONAR QUESTÃO -->
        <!-- ========================================= -->

        <div class="add-question-card">

            <div class="section-heading">

                <div class="section-icon">
                    <i class="bi bi-plus-lg"></i>
                </div>

                <div>
                    <h3>
                        Adicionar questão
                    </h3>

                    <p>
                        Selecione uma questão já cadastrada
                        no banco de questões.
                    </p>
                </div>

            </div>

            <div class="row g-3 align-items-end">

                <div class="col-lg-8">

                    <label class="form-label">
                        Questão
                    </label>

                    <select
                        v-model="selectedQuestionId"
                        class="form-select"
                        :disabled="loadingQuestions || saving"
                    >
                        <option value="">
                            {{
                                loadingQuestions
                                    ? "A carregar questões..."
                                    : "Selecione uma questão"
                            }}
                        </option>

                        <option
                            v-for="question in availableQuestions"
                            :key="question.id"
                            :value="question.id"
                        >
                            #{{ question.id }}
                            —
                            {{
                                truncate(
                                    question.statement,
                                    130
                                )
                            }}
                        </option>
                    </select>

                    <small class="text-muted">
                        {{ availableQuestions.length }}
                        questão(ões) disponível(eis)
                    </small>

                </div>

                <div class="col-lg-2">

                    <label class="form-label">
                        Cotação
                    </label>

                    <input
                        v-model.number="newQuestionMarks"
                        type="number"
                        min="0.01"
                        step="0.01"
                        class="form-control"
                        :disabled="saving"
                    />

                </div>

                <div class="col-lg-2">

                    <button
                        type="button"
                        class="btn btn-primary w-100"
                        :disabled="
                            saving ||
                            loadingQuestions ||
                            !selectedQuestionId
                        "
                        @click="addQuestion"
                    >
                        <span
                            v-if="saving"
                            class="spinner-border spinner-border-sm me-2"
                        ></span>

                        <i
                            v-else
                            class="bi bi-plus-lg me-2"
                        ></i>

                        Adicionar
                    </button>

                </div>

            </div>

        </div>

        <!-- ========================================= -->
        <!-- QUESTÕES DO EXAME -->
        <!-- ========================================= -->

        <div class="questions-card">

            <div class="questions-header">

                <div>
                    <h3>
                        Questões selecionadas
                    </h3>

                    <p>
                        Organize a ordem e defina a
                        cotação de cada questão.
                    </p>
                </div>

                <button
                    v-if="examQuestions.length"
                    type="button"
                    class="btn btn-outline-primary"
                    :disabled="saving"
                    @click="saveOrder()"
                >
                    <i class="bi bi-check2 me-2"></i>
                    Guardar ordem
                </button>

            </div>

            <!-- SEM QUESTÕES -->

            <div
                v-if="examQuestions.length === 0"
                class="empty-questions"
            >
                <div class="empty-icon">
                    <i class="bi bi-list-check"></i>
                </div>

                <h4>
                    Nenhuma questão adicionada
                </h4>

                <p>
                    Selecione questões acima para
                    começar a montar este exame.
                </p>
            </div>

            <!-- LISTA -->

            <div
                v-else
                class="question-list"
            >

                <div
                    v-for="(item, index) in examQuestions"
                    :key="item.id"
                    class="question-item"
                >

                    <!-- NÚMERO -->

                    <div class="question-number">
                        {{ index + 1 }}
                    </div>

                    <!-- CONTEÚDO -->

                    <div class="question-content">

                        <div class="question-tags">

                            <span class="tag">
                                {{ getQuestionType(item) }}
                            </span>

                            <span class="tag">
                                <i class="bi bi-book me-1"></i>
                                {{ getQuestionTopic(item) }}
                            </span>

                        </div>

                        <h4>
                            {{ getQuestionStatement(item) }}
                        </h4>

                    </div>

                    <!-- COTAÇÃO -->

                    <div class="question-marks">

                        <label>
                            Cotação
                        </label>

                        <input
                            v-model.number="item.marks"
                            type="number"
                            min="0.01"
                            step="0.01"
                            class="form-control"
                            @change="updateMarks(item)"
                        />

                    </div>

                    <!-- ORDEM -->

                    <div class="order-actions">

                        <button
                            type="button"
                            class="btn btn-light border"
                            title="Subir"
                            :disabled="
                                index === 0 ||
                                saving
                            "
                            @click="moveQuestion(index, -1)"
                        >
                            <i class="bi bi-chevron-up"></i>
                        </button>

                        <button
                            type="button"
                            class="btn btn-light border"
                            title="Descer"
                            :disabled="
                                index ===
                                examQuestions.length - 1 ||
                                saving
                            "
                            @click="moveQuestion(index, 1)"
                        >
                            <i class="bi bi-chevron-down"></i>
                        </button>

                    </div>

                    <!-- REMOVER -->

                    <button
                        type="button"
                        class="btn btn-outline-danger remove-button"
                        title="Remover do exame"
                        :disabled="saving"
                        @click="removeQuestion(item)"
                    >
                        <i class="bi bi-trash"></i>
                    </button>

                </div>

            </div>

        </div>

        <!-- ========================================= -->
        <!-- RODAPÉ -->
        <!-- ========================================= -->

        <div
            v-if="examQuestions.length"
            class="bottom-summary"
        >

            <div>
                <span>
                    Total de questões
                </span>

                <strong>
                    {{ examQuestions.length }}
                </strong>
            </div>

            <div>
                <span>
                    Cotação total
                </span>

                <strong>
                    {{ totalMarks.toFixed(2) }}
                </strong>
            </div>

            <div
                v-if="exam"
                class="comparison"
            >
                <span>
                    Cotação configurada no exame
                </span>

                <strong
                    :class="{
                        valid:
                            Number(exam.total_marks) ===
                            Number(totalMarks),
                        invalid:
                            Number(exam.total_marks) !==
                            Number(totalMarks)
                    }"
                >
                    {{ Number(exam.total_marks || 0).toFixed(2) }}
                </strong>
            </div>

        </div>

    </template>

</div>

</template>

<style scoped>
.exam-questions-page {
    padding-bottom: 45px;
}

/* =========================================
   LOADING
========================================= */

.loading-page {
    min-height: 500px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    color: #6c757d;
    gap: 15px;
}

/* =========================================
   HEADER
========================================= */

.page-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    gap: 25px;
    margin-bottom: 25px;
}

.back-button {
    border: 0;
    background: transparent;
    padding: 0;
    color: #6c757d;
    font-size: 0.84rem;
    margin-bottom: 17px;
}

.back-button:hover {
    color: #2d607e;
}

.eyebrow {
    display: flex;
    align-items: center;
    gap: 7px;
    color: #2d607e;
    font-size: 0.76rem;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    margin-bottom: 6px;
}

.page-header h1 {
    margin: 0;
    color: #182230;
    font-size: 2rem;
    font-weight: 800;
}

.page-header p {
    color: #6c757d;
    margin: 6px 0 0;
}

.header-actions {
    display: flex;
    gap: 10px;
}

.summary-box {
    min-width: 100px;
    background: #fff;
    border: 1px solid #e6ebf0;
    border-radius: 14px;
    padding: 11px 16px;
    text-align: center;
}

.summary-box span {
    display: block;
    color: #8a94a6;
    font-size: 0.72rem;
}

.summary-box strong {
    display: block;
    color: #182230;
    font-size: 1.2rem;
    margin-top: 2px;
}

/* =========================================
   EXAM INFO
========================================= */

.answer-review-card {
    margin: 0 0 24px;
    overflow: hidden;
    border: 1px solid #e4eaf1;
    border-radius: 16px;
    background: #fff;
    box-shadow: 0 8px 24px rgba(16, 24, 40, 0.045);
}

.answer-review-heading,
.answer-review-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 18px;
    padding: 18px 22px;
}

.answer-review-heading {
    border-bottom: 1px solid #edf0f3;
}

.answer-review-eyebrow {
    color: #2d607e;
    font-size: 0.7rem;
    font-weight: 800;
    letter-spacing: 0.08em;
    text-transform: uppercase;
}

.answer-review-heading h3 {
    margin: 3px 0;
    color: #182230;
    font-size: 1.1rem;
    font-weight: 800;
}

.answer-review-heading p,
.answer-review-footer small {
    margin: 0;
    color: #697586;
    font-size: 0.82rem;
}

.answer-progress {
    flex-shrink: 0;
    padding: 7px 11px;
    border-radius: 999px;
    background: #eef5ff;
    color: #3b7898;
    font-size: 0.76rem;
    font-weight: 700;
}

/* =========================================
   CARREGAR ENUNCIADO + GABARITO
========================================= */

.import-card {
    margin: 0 0 24px;
    padding: 20px 22px;
    border: 1px solid #e4eaf1;
    border-radius: 16px;
    background: #fff;
    box-shadow: 0 8px 24px rgba(16, 24, 40, 0.045);
}

.import-heading {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 18px;
    padding-bottom: 16px;
    border-bottom: 1px solid #edf0f3;
}

.import-eyebrow {
    color: #2d607e;
    font-size: 0.7rem;
    font-weight: 800;
    letter-spacing: 0.08em;
    text-transform: uppercase;
}

.import-heading h3 {
    margin: 3px 0;
    color: #182230;
    font-size: 1.1rem;
    font-weight: 800;
}

.import-heading p {
    margin: 0;
    max-width: 620px;
    color: #697586;
    font-size: 0.82rem;
}

.import-badge {
    flex-shrink: 0;
    padding: 7px 11px;
    border-radius: 999px;
    background: #eef5ff;
    color: #3b7898;
    font-size: 0.76rem;
    font-weight: 700;
}

.import-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
    gap: 14px;
    padding: 18px 0;
}

.import-field {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 14px 16px;
    border: 1px dashed #cfd8e3;
    border-radius: 12px;
    background: #f8fafc;
    cursor: pointer;
}

.import-field-title {
    display: flex;
    align-items: center;
    gap: 8px;
    color: #182230;
    font-size: 0.84rem;
    font-weight: 700;
}

.import-field input {
    font-size: 0.8rem;
}

.import-field small {
    color: #697586;
    font-size: 0.74rem;
    overflow-wrap: anywhere;
}

.import-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 18px;
    padding-top: 16px;
    border-top: 1px solid #edf0f3;
}

.import-footer small {
    margin: 0;
    color: #697586;
    font-size: 0.82rem;
}

.import-report {
    color: #1f6f4a !important;
    font-weight: 600;
}

.import-warning {
    margin: 12px 0 0;
    padding: 10px 12px;
    border-radius: 10px;
    background: #fff7e8;
    color: #8a5b12;
    font-size: 0.78rem;
}

.answer-question-list {
    max-height: 68vh;
    overflow-y: auto;
}

.answer-question-row {
    padding: 14px 22px;
    border-bottom: 1px solid #edf0f3;
}

.answer-question-title {
    display: flex;
    align-items: flex-start;
    gap: 11px;
}

.answer-question-title p {
    margin: 1px 0 10px;
    color: #253143;
    font-size: 0.9rem;
    font-weight: 600;
    line-height: 1.5;
    white-space: pre-wrap;
}

.answer-number {
    display: inline-flex;
    width: 28px;
    height: 28px;
    flex: 0 0 28px;
    align-items: center;
    justify-content: center;
    border-radius: 9px;
    background: #eef5ff;
    color: #3b7898;
    font-size: 0.78rem;
    font-weight: 800;
}

.answer-input-label {
    display: block;
    margin: 0 0 5px 39px;
    color: #697586;
    font-size: 0.7rem;
    font-weight: 700;
}

.answer-input {
    max-width: 230px;
    margin-left: 39px;
}

.answer-review-footer {
    border-top: 1px solid #edf0f3;
    background: #fbfcfe;
}

.exam-info-card {
    background: linear-gradient(
        135deg,
        #f7faff,
        #ffffff
    );
    border: 1px solid #dfeafb;
    border-radius: 20px;
    padding: 22px;
    margin-bottom: 22px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 25px;
}

.exam-main-info {
    display: flex;
    align-items: center;
    gap: 15px;
}

.exam-icon {
    width: 58px;
    height: 58px;
    min-width: 58px;
    border-radius: 17px;
    background: #eaf2ff;
    color: #2d607e;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 1.55rem;
}

.exam-type {
    display: block;
    color: #2d607e;
    font-size: 0.73rem;
    font-weight: 800;
    text-transform: uppercase;
}

.exam-main-info h2 {
    margin: 4px 0 5px;
    color: #182230;
    font-size: 1.25rem;
    font-weight: 800;
}

.exam-main-info p {
    margin: 0;
    color: #6c757d;
    font-size: 0.82rem;
}

.exam-main-info p span {
    margin: 0 5px;
}

.exam-info-stats {
    display: flex;
    gap: 25px;
}

.exam-info-stats small {
    display: block;
    color: #8a94a6;
    font-size: 0.7rem;
}

.exam-info-stats strong {
    display: block;
    color: #263343;
    margin-top: 4px;
}

.exam-info-stats strong.published {
    color: #198754;
}

/* =========================================
   ADD QUESTION
========================================= */

.add-question-card,
.questions-card {
    background: #fff;
    border: 1px solid #e5eaf0;
    border-radius: 20px;
    box-shadow: 0 6px 22px rgba(16, 24, 40, 0.035);
}

.add-question-card {
    padding: 22px;
    margin-bottom: 22px;
}

.section-heading {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-bottom: 20px;
}

.section-icon {
    width: 42px;
    height: 42px;
    border-radius: 12px;
    background: #eaf2ff;
    color: #2d607e;
    display: flex;
    align-items: center;
    justify-content: center;
}

.section-heading h3,
.questions-header h3 {
    margin: 0;
    color: #1f2937;
    font-size: 1.05rem;
    font-weight: 800;
}

.section-heading p,
.questions-header p {
    margin: 3px 0 0;
    color: #7a8595;
    font-size: 0.8rem;
}

.form-label {
    color: #374151;
    font-size: 0.82rem;
    font-weight: 700;
    margin-bottom: 6px;
}

.form-control,
.form-select {
    min-height: 42px;
    border-color: #dfe4ea;
    border-radius: 10px;
}

.form-control:focus,
.form-select:focus {
    border-color: #86b7fe;
    box-shadow: 0 0 0 0.2rem rgba(45, 96, 126, 0.1);
}

/* =========================================
   QUESTIONS CARD
========================================= */

.questions-header {
    padding: 20px 22px;
    border-bottom: 1px solid #edf0f3;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 15px;
}

.question-list {
    padding: 10px;
}

.question-item {
    display: grid;
    grid-template-columns: 46px minmax(0, 1fr) 105px auto auto;
    align-items: center;
    gap: 15px;
    padding: 15px;
    border: 1px solid #edf0f3;
    border-radius: 15px;
    margin-bottom: 10px;
    transition: background 0.2s ease,
        border-color 0.2s ease;
}

.question-item:last-child {
    margin-bottom: 0;
}

.question-item:hover {
    background: #fbfcfe;
    border-color: #dbe4ef;
}

.question-number {
    width: 40px;
    height: 40px;
    border-radius: 12px;
    background: #eef5ff;
    color: #2d607e;
    display: flex;
    align-items: center;
    justify-content: center;
    font-weight: 800;
}

.question-content {
    min-width: 0;
}

.question-tags {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-bottom: 7px;
}

.tag {
    display: inline-flex;
    align-items: center;
    padding: 4px 8px;
    border-radius: 50px;
    background: #f1f4f7;
    color: #687386;
    font-size: 0.68rem;
    font-weight: 700;
}

.question-content h4 {
    margin: 0;
    color: #293443;
    font-size: 0.88rem;
    line-height: 1.5;
    font-weight: 600;
}

.question-marks label {
    display: block;
    color: #8a94a6;
    font-size: 0.68rem;
    margin-bottom: 4px;
}

.question-marks .form-control {
    min-height: 37px;
    width: 90px;
}

.order-actions {
    display: flex;
    gap: 5px;
}

.order-actions .btn {
    width: 35px;
    height: 35px;
    padding: 0;
}

.remove-button {
    width: 35px;
    height: 35px;
    padding: 0;
}

/* =========================================
   EMPTY
========================================= */

.empty-questions {
    padding: 60px 20px;
    text-align: center;
}

.empty-icon {
    width: 70px;
    height: 70px;
    margin: 0 auto 15px;
    border-radius: 20px;
    background: #f2f5f8;
    color: #7b8797;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 1.8rem;
}

.empty-questions h4 {
    color: #293443;
    font-weight: 800;
}

.empty-questions p {
    color: #7a8595;
    margin-bottom: 0;
}

/* =========================================
   BOTTOM SUMMARY
========================================= */

.bottom-summary {
    margin-top: 20px;
    background: #182230;
    color: #fff;
    border-radius: 18px;
    padding: 18px 22px;
    display: flex;
    justify-content: flex-end;
    gap: 45px;
}

.bottom-summary span {
    display: block;
    color: #aeb8c6;
    font-size: 0.7rem;
}

.bottom-summary strong {
    display: block;
    font-size: 1.05rem;
    margin-top: 3px;
}

.bottom-summary .valid {
    color: #75d6a1;
}

.bottom-summary .invalid {
    color: #ff9b9b;
}

/* =========================================
   RESPONSIVO
========================================= */

@media (max-width: 991px) {
    .page-header {
        align-items: flex-start;
        flex-direction: column;
    }

    .exam-info-card {
        align-items: flex-start;
        flex-direction: column;
    }

    .exam-info-stats {
        width: 100%;
        justify-content: space-between;
    }

    .question-item {
        grid-template-columns: 46px minmax(0, 1fr);
    }

    .question-marks,
    .order-actions,
    .remove-button {
        grid-column: 2;
    }

    .question-marks {
        display: flex;
        align-items: center;
        gap: 10px;
    }

    .question-marks label {
        margin-bottom: 0;
    }
}

@media (max-width: 575px) {
    .header-actions {
        width: 100%;
    }

    .summary-box {
        flex: 1;
    }

    .exam-info-stats {
        gap: 12px;
    }

    .questions-header {
        align-items: flex-start;
        flex-direction: column;
    }

    .questions-header .btn {
        width: 100%;
    }

    .bottom-summary {
        justify-content: space-between;
        gap: 15px;
        flex-wrap: wrap;
    }
}
</style>
