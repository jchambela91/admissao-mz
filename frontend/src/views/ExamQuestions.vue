<script setup>
import { ref, computed, nextTick, onMounted } from "vue";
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
const answerDrafts = ref({});
const answerSnapshots = ref({});
const savingAnswerId = ref(null);

const loading = ref(false);
const loadingQuestions = ref(false);
const saving = ref(false);
const validatingPublication = ref(false);

// Questão em falta (a extracção do PDF não a apanhou)
const manualQuestionOpen = ref(false);
const manualQuestionSaving = ref(false);
const manualQuestionError = ref("");
const manualQuestion = ref({
    question_number: "",
    statement: "",
    options: { A: "", B: "", C: "", D: "", E: "" },
    answer: ""
});

const importExamFile = ref(null);
const importAnswerFile = ref(null);
const importing = ref(false);
const importReport = ref(null);
const answerReviewSection = ref(null);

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

// Enquanto o exame está em revisão as questões ainda não foram
// aprovadas em exam_questions; nesse caso o cabeçalho mostra o
// conjunto extraído e a cotação definida no exame.
const displayedQuestionCount = computed(() =>
    examQuestions.value.length || answerQuestions.value.length
);

const displayedMarks = computed(() =>
    totalMarks.value > 0
        ? totalMarks.value
        : Number(exam.value?.total_marks || 0)
);

const completedAnswers = computed(() =>
    answerQuestions.value.filter((question) => {
        const draft = answerDrafts.value[question.id];

        return Boolean(
            draft &&
            String(draft.statement || "").trim() &&
            String(draft.answer || "").trim() &&
            String(draft.question_number ?? "").trim()
        );
    }).length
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

const buildAnswerDraft = (question) => {
    const correct = question.options?.find((option) => option.is_correct === true);

    return {
        question_number: question.question_number ?? "",
        statement: question.statement || "",
        answer: String(correct?.option_letter || "").toUpperCase(),
        options: Object.fromEntries(
            (question.options || []).map((option) => [
                String(option.option_letter || "").toUpperCase(),
                option.option_text || ""
            ])
        )
    };
};

const loadAnswerQuestions = async () => {
    try {
        const response = await api.get(`/extraction/exams/${examId}/questions`);

        // Ordena pelo número impresso para a lista de validação
        // seguir a ordem do enunciado, mesmo com saltos.
        answerQuestions.value = (response.data.questions || [])
            .slice()
            .sort(
                (a, b) =>
                    Number(a.question_number || 0) -
                    Number(b.question_number || 0)
            );

        answerDrafts.value = Object.fromEntries(
            answerQuestions.value.map((question) => [
                question.id,
                buildAnswerDraft(question)
            ])
        );
        answerSnapshots.value = Object.fromEntries(
            answerQuestions.value.map((question) => [
                question.id,
                buildAnswerDraft(question)
            ])
        );
    } catch (err) {
        // Exames montados manualmente podem não ter questões extraídas.
        answerQuestions.value = [];
        answerDrafts.value = {};
        answerSnapshots.value = {};
    }
};

const questionLetters = (question) =>
    (question.options || [])
        .map((option) => String(option.option_letter).toUpperCase())
        .filter(Boolean);

const normalizeAnswer = (question) => {
    const draft = answerDrafts.value[question.id];

    if (!draft) return;

    draft.answer = String(draft.answer || "")
        .toUpperCase()
        .replace(/[^A-Z]/g, "")
        .slice(0, 2);
};

// Compara o texto das alternativas A–E do rascunho com o que
// veio do banco (o botão Guardar só fica ativo com diferenças).
const sameOptionTexts = (draftOptions = {}, snapshotOptions = {}) => {
    const letters = new Set([
        ...Object.keys(draftOptions || {}),
        ...Object.keys(snapshotOptions || {})
    ]);

    for (const letter of letters) {
        if (
            String(draftOptions?.[letter] ?? "").trim() !==
            String(snapshotOptions?.[letter] ?? "").trim()
        ) {
            return false;
        }
    }

    return true;
};

// Alternativas desta questão que estão sem texto no rascunho:
// impedem a publicação, porque question_options.option_text é
// obrigatório na questão oficial.
const emptyOptionLetters = (question) => {
    const draft = answerDrafts.value[question.id];

    if (!draft) return [];

    return questionLetters(question).filter(
        (letter) => !String(draft.options?.[letter] || "").trim()
    );
};

// A alternativa escolhida como correta fica destacada na lista.
const isCorrectLetter = (question, letter) =>
    String(answerDrafts.value[question.id]?.answer || "")
        .toUpperCase() === letter;

const isDraftDirty = (question) => {
    const draft = answerDrafts.value[question.id];
    const snapshot = answerSnapshots.value[question.id];

    if (!draft || !snapshot) return false;

    return (
        String(draft.statement || "").trim() !==
            String(snapshot.statement || "").trim() ||
        String(draft.question_number ?? "").trim() !==
            String(snapshot.question_number ?? "").trim() ||
        String(draft.answer || "").trim().toUpperCase() !==
            String(snapshot.answer || "").trim().toUpperCase() ||
        !sameOptionTexts(draft.options, snapshot.options)
    );
};

const validateDraft = (question) => {
    const draft = answerDrafts.value[question.id];
    const number = Number(draft?.question_number);
    const letters = questionLetters(question);

    if (!String(draft?.statement || "").trim()) {
        throw new Error(
            `Escreva o enunciado da questão ${draft?.question_number || ""}.`.trim()
        );
    }

    if (!Number.isInteger(number) || number < 1) {
        throw new Error("O número da questão deve ser um inteiro positivo.");
    }

    const letter = String(draft.answer || "").trim().toUpperCase();

    if (!letters.includes(letter)) {
        throw new Error(
            `A resposta da questão ${number} deve ser uma das alternativas: ${letters.join(", ") || "sem alternativas definidas"}.`
        );
    }

    return { number, letter };
};

const saveAnswerDraft = async (question, showMessage = true) => {
    savingAnswerId.value = question.id;

    try {
        const { number, letter } = validateDraft(question);
        const draft = answerDrafts.value[question.id];
        const statement = String(draft.statement).trim();
        const optionTexts = { ...(draft.options || {}) };

        await api.put(`/extraction/questions/${question.id}`, {
            statement,
            question_number: number,
            answer: letter,
            option_texts: optionTexts
        });

        question.statement = statement;
        question.question_number = number;
        (question.options || []).forEach((option) => {
            const optionLetter =
                String(option.option_letter).toUpperCase();

            option.is_correct = optionLetter === letter;

            if (
                Object.prototype.hasOwnProperty.call(
                    optionTexts,
                    optionLetter
                )
            ) {
                option.option_text = optionTexts[optionLetter];
            }
        });

        answerDrafts.value[question.id] = {
            question_number: number,
            statement,
            answer: letter,
            options: { ...optionTexts }
        };
        answerSnapshots.value[question.id] = { ...answerDrafts.value[question.id] };

        if (showMessage) {
            success.value = `Questão ${number} guardada.`;
        }

        return true;
    } catch (err) {
        error.value =
            err.response?.data?.message ||
            err.message ||
            `Não foi possível guardar a questão ${question.question_number || question.id}.`;

        return false;
    } finally {
        savingAnswerId.value = null;
    }
};

const saveAllAnswerDrafts = async () => {
    for (const question of answerQuestions.value) {
        if (!isDraftDirty(question)) continue;

        const saved = await saveAnswerDraft(question, false);

        if (!saved) return false;
    }

    return true;
};

const validateAnswersAndPublish = async () => {
    clearMessages();
    if (!answerQuestions.value.length) {
        error.value = "Este exame ainda não tem questões extraídas para validar.";
        return;
    }
    if (completedAnswers.value !== answerQuestions.value.length) {
        error.value = "Preencha o número e a resposta de todas as questões antes de publicar.";
        return;
    }

    validatingPublication.value = true;
    try {
        const numbers = new Set();

        for (const question of answerQuestions.value) {
            const { number } = validateDraft(question);

            if (numbers.has(number)) {
                throw new Error(
                    `O número ${number} está repetido. Cada questão precisa do seu próprio número.`
                );
            }

            numbers.add(number);
        }

        const savedAll = await saveAllAnswerDrafts();

        if (!savedAll) return;

        const answers = Object.fromEntries(
            answerQuestions.value.map((question) => {
                const draft = answerDrafts.value[question.id];

                return [
                    String(Number(draft.question_number)),
                    String(draft.answer).trim().toUpperCase()
                ];
            })
        );
        const response = await api.post(
            `/exams/${examId}/validate-publish`,
            { answers }
        );
        success.value = response.data.message || "Exame publicado com sucesso.";
        await loadAll();
    } catch (err) {
        error.value =
            err.response?.data?.message ||
            err.message ||
            "Não foi possível validar e publicar o exame.";
    } finally {
        validatingPublication.value = false;
    }
};

// =====================================================
// QUESTÃO EM FALTA
// =====================================================

const manualLetters = ["A", "B", "C", "D", "E"];

// Sugere o primeiro número que falta na sequência do exame
// (41, 42, 44 -> 43) e, se não houver buracos, o seguinte.
const suggestQuestionNumber = () => {
    const numbers = answerQuestions.value
        .map((question) => Number(question.question_number))
        .filter((number) => Number.isInteger(number) && number > 0)
        .sort((a, b) => a - b);

    if (!numbers.length) return 1;

    for (let index = 1; index < numbers.length; index += 1) {
        if (numbers[index] - numbers[index - 1] > 1) {
            return numbers[index - 1] + 1;
        }
    }

    return numbers[numbers.length - 1] + 1;
};

const openManualQuestion = () => {
    manualQuestion.value = {
        question_number: suggestQuestionNumber(),
        statement: "",
        options: { A: "", B: "", C: "", D: "", E: "" },
        answer: ""
    };
    manualQuestionError.value = "";
    manualQuestionOpen.value = true;
};

const closeManualQuestion = () => {
    manualQuestionOpen.value = false;
    manualQuestionError.value = "";
};

const saveManualQuestion = async () => {
    manualQuestionError.value = "";

    const draft = manualQuestion.value;
    const statement = String(draft.statement || "").trim();

    const options = manualLetters
        .map((letter) => ({
            letter,
            text: String(draft.options?.[letter] || "").trim()
        }))
        .filter((option) => option.text);

    if (!statement) {
        manualQuestionError.value = "Escreva o enunciado da questão.";
        return;
    }

    if (options.length < 2) {
        manualQuestionError.value =
            "Preencha pelo menos duas alternativas.";
        return;
    }

    if (!options.some((option) => option.letter === draft.answer)) {
        manualQuestionError.value =
            "Escolha a alternativa correta entre as que preencheu.";
        return;
    }

    manualQuestionSaving.value = true;

    try {
        await api.post(`/extraction/exams/${examId}/questions`, {
            question_number: Number(draft.question_number),
            statement,
            answer: draft.answer,
            options
        });

        closeManualQuestion();

        await loadAll();

        success.value =
            "Questão adicionada. Confirme as respostas e publique no fim.";
    } catch (err) {
        manualQuestionError.value =
            err.response?.data?.message ||
            err.message ||
            "Não foi possível adicionar a questão.";
    } finally {
        manualQuestionSaving.value = false;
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

        // Abre o painel de revisão: a publicação só
        // acontece no fim, depois da correcção.
        await nextTick();

        answerReviewSection.value?.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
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
        // A ordem é gravada SEM renumerar: o enunciado impresso
        // salta números (a Química 2019 não tem 8, 21, 53 nem 59)
        // e o aluno tem de ver o mesmo número que está no PDF.
        // Renumerar 1..N apagava esses saltos e desalinhava o
        // gabarito da folha de respostas.
        for (const item of examQuestions.value) {
            const questionNumber = Number(item.question_number);

            const payload = {
                marks: Number(item.marks)
            };

            if (Number.isInteger(questionNumber) && questionNumber > 0) {
                payload.question_number = questionNumber;
            }

            await api.put(
                `/exam-questions/${item.id}`,
                payload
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
                        {{ displayedQuestionCount }}
                    </strong>
                </div>

                <div class="summary-box">
                    <span>Cotação</span>
                    <strong>
                        {{ displayedMarks.toFixed(2) }}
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
                        {{ displayedMarks.toFixed(2) }}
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
                        O sistema extrai as questões e aplica as respostas; a revisão abre
                        logo abaixo e a publicação fica para o fim.
                    </p>
                </div>
                <span class="import-badge">revisão</span>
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
                    {{ importReport.aprovadas }} já aprovadas
                    <template v-if="importReport.sem_gabarito">
                        · {{ importReport.sem_gabarito }} sem gabarito
                    </template>
                    · {{ importReport.publicado ? 'exame publicado' : 'revisão aberta' }}
                </small>
                <small v-else>
                    Pode enviar só o gabarito para corrigir um exame que já tem questões. Depois reveja e publique abaixo.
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
                    {{ importing ? 'A processar...' : 'Carregar, corrigir e revisar' }}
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
            v-if="answerQuestions.length"
            ref="answerReviewSection"
            class="answer-review-card"
        >
            <div class="answer-review-heading">
                <div>
                    <span class="answer-review-eyebrow">Validação do gabarito</span>
                    <h3>Respostas do exame</h3>
                    <p>Corrija o enunciado, indique a alternativa correta e confirme o número que identifica a resposta.</p>
                </div>
                <div class="answer-heading-actions">
                    <span class="answer-progress">
                        {{ completedAnswers }}/{{ answerQuestions.length }} respondidas
                    </span>
                    <button
                        type="button"
                        class="btn btn-sm btn-outline-primary"
                        @click="openManualQuestion"
                    >
                        <i class="bi bi-plus-lg me-1"></i>
                        Adicionar questão em falta
                    </button>
                </div>
            </div>

            <div class="answer-question-list">
                <article
                    v-for="question in answerQuestions"
                    :key="question.id"
                    class="answer-question-row"
                >
                    <label
                        class="answer-field-label"
                        :for="`answer-statement-${question.id}`"
                    >
                        Questão {{ answerDrafts[question.id].question_number || '?' }} — enunciado editável
                    </label>
                    <textarea
                        :id="`answer-statement-${question.id}`"
                        v-model="answerDrafts[question.id].statement"
                        class="form-control answer-statement-input"
                        rows="2"
                        :disabled="savingAnswerId === question.id"
                    ></textarea>

                    <div class="answer-field answer-field-answer">
                        <label
                            class="answer-field-label"
                            :for="`answer-${question.id}`"
                        >Alternativa correta (A · B · C · D · E)</label>
                        <select
                            :id="`answer-${question.id}`"
                            v-model="answerDrafts[question.id].answer"
                            class="form-select answer-select"
                            :disabled="savingAnswerId === question.id"
                        >
                            <option value="">Escolha a alternativa</option>
                            <option
                                v-for="letter in questionLetters(question)"
                                :key="letter"
                                :value="letter"
                            >
                                {{ letter }}
                            </option>
                        </select>
                    </div>

                    <div class="answer-field answer-field-answer">
                        <span class="answer-field-label">
                            Texto das alternativas — editável
                        </span>
                        <div class="answer-options">
                            <label
                                v-for="letter in questionLetters(question)"
                                :key="letter"
                                class="answer-option-row"
                                :class="{
                                    'is-correct': isCorrectLetter(question, letter)
                                }"
                            >
                                <span class="answer-option-letter">{{ letter }}</span>
                                <input
                                    v-model="answerDrafts[question.id].options[letter]"
                                    type="text"
                                    class="form-control answer-option-input"
                                    :placeholder="`Texto da alternativa ${letter}`"
                                    :disabled="savingAnswerId === question.id"
                                />
                            </label>
                        </div>
                        <small
                            v-if="emptyOptionLetters(question).length"
                            class="answer-hint answer-hint-warning"
                        >
                            Alternativa(s) sem texto ({{ emptyOptionLetters(question).join(', ') }})
                            impedem a publicação.
                        </small>
                    </div>

                    <div class="answer-bottom-row">
                        <div class="answer-field answer-field-number">
                            <label
                                class="answer-field-label"
                                :for="`answer-number-${question.id}`"
                            >Nº da questão (ID da resposta)</label>
                            <input
                                :id="`answer-number-${question.id}`"
                                v-model.number="answerDrafts[question.id].question_number"
                                type="number"
                                min="1"
                                step="1"
                                class="form-control answer-number-input"
                                :disabled="savingAnswerId === question.id"
                            />
                        </div>

                        <div class="answer-save">
                            <button
                                type="button"
                                class="btn btn-outline-primary"
                                :disabled="
                                    savingAnswerId === question.id ||
                                    !isDraftDirty(question)
                                "
                                @click="saveAnswerDraft(question)"
                            >
                                <span
                                    v-if="savingAnswerId === question.id"
                                    class="spinner-border spinner-border-sm me-2"
                                ></span>
                                <i v-else class="bi bi-save me-2"></i>
                                Guardar
                            </button>
                        </div>
                    </div>
                </article>
            </div>

            <div class="answer-review-footer">
                <small>
                    As edições são guardadas antes de publicar. Todas as questões precisam de número e resposta válida.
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
        <!-- QUESTÃO EM FALTA (MODAL)                  -->
        <!-- ========================================= -->

        <div
            v-if="manualQuestionOpen"
            class="manual-question-overlay"
            @click.self="closeManualQuestion"
        >
            <div
                class="manual-question-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="manual-question-title"
            >
                <header class="manual-question-header">
                    <div>
                        <span class="answer-review-eyebrow">Questão em falta</span>
                        <h3 id="manual-question-title">Adicionar questão ao exame</h3>
                    </div>
                    <button
                        type="button"
                        class="btn-close"
                        aria-label="Fechar"
                        @click="closeManualQuestion"
                    ></button>
                </header>

                <div class="manual-question-body">
                    <div class="manual-question-top">
                        <div class="answer-field">
                            <label class="answer-field-label" for="manual-number">
                                Nº da questão
                            </label>
                            <input
                                id="manual-number"
                                v-model.number="manualQuestion.question_number"
                                type="number"
                                min="1"
                                step="1"
                                class="form-control answer-number-input"
                            />
                        </div>

                        <div class="answer-field">
                            <label class="answer-field-label" for="manual-answer">
                                Alternativa correta
                            </label>
                            <select
                                id="manual-answer"
                                v-model="manualQuestion.answer"
                                class="form-select answer-select"
                            >
                                <option value="">Escolha</option>
                                <option
                                    v-for="letter in manualLetters"
                                    :key="letter"
                                    :value="letter"
                                >
                                    {{ letter }}
                                </option>
                            </select>
                        </div>
                    </div>

                    <label class="answer-field-label" for="manual-statement">
                        Enunciado
                    </label>
                    <textarea
                        id="manual-statement"
                        v-model="manualQuestion.statement"
                        rows="4"
                        class="form-control"
                        placeholder="Escreva o enunciado completo da questão"
                    ></textarea>

                    <div class="manual-options">
                        <div
                            v-for="letter in manualLetters"
                            :key="letter"
                            class="manual-option"
                        >
                            <span class="manual-option-letter">{{ letter }}</span>
                            <input
                                v-model="manualQuestion.options[letter]"
                                type="text"
                                class="form-control"
                                :placeholder="`Resposta da alternativa ${letter}`"
                            />
                        </div>
                    </div>

                    <p v-if="manualQuestionError" class="manual-question-error">
                        {{ manualQuestionError }}
                    </p>
                </div>

                <footer class="manual-question-footer">
                    <small>
                        A questão é guardada em revisão; publique depois de confirmar todas as respostas.
                    </small>
                    <div class="manual-question-actions">
                        <button
                            type="button"
                            class="btn btn-outline-secondary"
                            :disabled="manualQuestionSaving"
                            @click="closeManualQuestion"
                        >
                            Cancelar
                        </button>
                        <button
                            type="button"
                            class="btn btn-primary"
                            :disabled="manualQuestionSaving"
                            @click="saveManualQuestion"
                        >
                            <span
                                v-if="manualQuestionSaving"
                                class="spinner-border spinner-border-sm me-2"
                            ></span>
                            <i v-else class="bi bi-save me-2"></i>
                            Guardar questão
                        </button>
                    </div>
                </footer>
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

.answer-heading-actions {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 8px;
    flex-shrink: 0;
}

.manual-question-overlay {
    position: fixed;
    inset: 0;
    z-index: 1055;
    display: flex;
    align-items: flex-start;
    justify-content: center;
    padding: 40px 16px;
    overflow-y: auto;
    background: rgba(16, 24, 40, 0.45);
}

.manual-question-modal {
    width: 100%;
    max-width: 640px;
    border-radius: 16px;
    background: #fff;
    box-shadow: 0 24px 60px rgba(16, 24, 40, 0.22);
}

.manual-question-header,
.manual-question-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    padding: 16px 22px;
}

.manual-question-header {
    border-bottom: 1px solid #edf0f3;
}

.manual-question-header h3 {
    margin: 3px 0 0;
    color: #182230;
    font-size: 1.05rem;
    font-weight: 800;
}

.manual-question-body {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 18px 22px;
}

.manual-question-top {
    display: flex;
    gap: 18px;
}

.manual-options {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin-top: 4px;
}

.manual-option {
    display: flex;
    align-items: center;
    gap: 10px;
}

.manual-option-letter {
    flex-shrink: 0;
    width: 26px;
    height: 26px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    background: #eef5ff;
    color: #2d607e;
    font-size: 0.78rem;
    font-weight: 800;
}

.manual-question-error {
    margin: 0;
    padding: 8px 12px;
    border-radius: 10px;
    background: #fdecec;
    color: #b42318;
    font-size: 0.82rem;
    font-weight: 600;
}

.manual-question-footer {
    border-top: 1px solid #edf0f3;
}

.manual-question-footer small {
    color: #697586;
    font-size: 0.78rem;
}

.manual-question-actions {
    display: flex;
    gap: 10px;
    flex-shrink: 0;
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

.answer-field-answer {
    margin-bottom: 10px;
}

.answer-select {
    max-width: 96px;
    padding-left: 0.5rem;
    padding-right: 1.5rem;
    background-position: right 0.4rem center;
    font-weight: 700;
    text-align: center;
}

.answer-text-input {
    width: 100%;
    border: 1px solid #dfe5ec;
    border-radius: 10px;
    color: #253143;
    font-size: 0.9rem;
    font-weight: 600;
    line-height: 1.5;
    resize: vertical;
}

.answer-text-input:focus {
    border-color: #8fb8d8;
    box-shadow: 0 0 0 3px rgba(59, 120, 152, 0.12);
}

.answer-field-label {
    display: block;
    margin-bottom: 5px;
    color: #697586;
    font-size: 0.7rem;
    font-weight: 700;
    letter-spacing: 0.02em;
    text-transform: uppercase;
}

.answer-statement-input {
    width: 100%;
    margin-bottom: 10px;
    border: 1px solid #dfe5ec;
    border-radius: 10px;
    color: #253143;
    font-size: 0.9rem;
    font-weight: 600;
    line-height: 1.5;
    resize: vertical;
}

.answer-statement-input:focus {
    border-color: #8fb8d8;
    box-shadow: 0 0 0 3px rgba(59, 120, 152, 0.12);
}

.answer-bottom-row {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: 14px;
}

.answer-field {
    display: flex;
    flex-direction: column;
}

.answer-field-number {
    max-width: 170px;
}

.answer-number-input {
    max-width: 96px;
    text-align: center;
    font-weight: 700;
}

.answer-hint {
    margin-top: 4px;
    color: #8a94a6;
    font-size: 0.68rem;
}

.answer-hint-warning {
    color: #b54708;
    font-weight: 600;
}

.answer-options {
    display: flex;
    flex-direction: column;
    gap: 6px;
}

.answer-option-row {
    display: flex;
    align-items: center;
    gap: 10px;
    margin: 0;
    padding: 4px 6px;
    border: 1px solid transparent;
    border-radius: 10px;
}

.answer-option-row.is-correct {
    border-color: #b7e0c4;
    background: #f2fbf5;
}

.answer-option-letter {
    flex-shrink: 0;
    width: 26px;
    height: 26px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    background: #eef5ff;
    color: #2d607e;
    font-size: 0.78rem;
    font-weight: 800;
}

.answer-option-input {
    border: 1px solid #dfe5ec;
    border-radius: 10px;
    font-size: 0.88rem;
}

.answer-save {
    margin-left: auto;
    align-self: center;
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
