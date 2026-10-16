<script setup>
import { ref, computed, onMounted, nextTick } from "vue";
import api from "../services/api";
import { Modal } from "bootstrap";

/*
|--------------------------------------------------------------------------
| ESTADO
|--------------------------------------------------------------------------
*/

const questions = ref([]);
const topics = ref([]);

const loading = ref(false);
const saving = ref(false);

const error = ref("");
const formError = ref("");

const search = ref("");
const selectedTopic = ref("");
const selectedType = ref("");
const selectedDifficulty = ref("");
const selectedStatus = ref("");

const isEditing = ref(false);
const editingId = ref(null);

const questionModal = ref(null);
let modalInstance = null;

/*
|--------------------------------------------------------------------------
| FORMULÁRIO
|--------------------------------------------------------------------------
*/

const form = ref({
    topic_id: "",
    statement: "",
    type: "multiple_choice",
    difficulty: "medium",
    explanation: "",
    marks: 1,
    status: true,

    options: [
        {
            option_letter: "A",
            option_text: "",
            is_correct: false
        },
        {
            option_letter: "B",
            option_text: "",
            is_correct: false
        },
        {
            option_letter: "C",
            option_text: "",
            is_correct: false
        },
        {
            option_letter: "D",
            option_text: "",
            is_correct: false
        }
    ]
});

/*
|--------------------------------------------------------------------------
| QUESTÕES FILTRADAS
|--------------------------------------------------------------------------
*/

const filteredQuestions = computed(() => {
    let result = [...questions.value];

    /*
    |--------------------------------------------------------------------------
    | PESQUISA
    |--------------------------------------------------------------------------
    */

    if (search.value.trim()) {
        const term = search.value.toLowerCase().trim();

        result = result.filter((question) => {
            const statement =
                question.statement?.toLowerCase() || "";

            const topicName =
                question.topic?.name?.toLowerCase() || "";

            const subjectName =
                question.topic?.subject?.name?.toLowerCase() || "";

            return (
                statement.includes(term) ||
                topicName.includes(term) ||
                subjectName.includes(term)
            );
        });
    }

    /*
    |--------------------------------------------------------------------------
    | TÓPICO
    |--------------------------------------------------------------------------
    */

    if (selectedTopic.value) {
        result = result.filter(
            (question) =>
                String(question.topic_id) ===
                String(selectedTopic.value)
        );
    }

    /*
    |--------------------------------------------------------------------------
    | TIPO
    |--------------------------------------------------------------------------
    */

    if (selectedType.value) {
        result = result.filter(
            (question) =>
                question.type === selectedType.value
        );
    }

    /*
    |--------------------------------------------------------------------------
    | DIFICULDADE
    |--------------------------------------------------------------------------
    */

    if (selectedDifficulty.value) {
        result = result.filter(
            (question) =>
                question.difficulty ===
                selectedDifficulty.value
        );
    }

    /*
    |--------------------------------------------------------------------------
    | ESTADO
    |--------------------------------------------------------------------------
    */

    if (selectedStatus.value !== "") {
        result = result.filter(
            (question) =>
                String(question.status) ===
                String(selectedStatus.value)
        );
    }

    return result;
});

/*
|--------------------------------------------------------------------------
| CARREGAR TÓPICOS
|--------------------------------------------------------------------------
*/

const loadTopics = async () => {
    try {
        const response = await api.get("/topics");

        topics.value =
            response.data.topics ||
            response.data.data ||
            [];
    } catch (err) {
        console.error(
            "Erro ao carregar tópicos:",
            err
        );
    }
};

/*
|--------------------------------------------------------------------------
| CARREGAR QUESTÕES
|--------------------------------------------------------------------------
*/

const loadQuestions = async () => {
    loading.value = true;
    error.value = "";

    try {
        const response =
            await api.get("/questions");

        questions.value =
            response.data.questions ||
            response.data.data ||
            [];
    } catch (err) {
        console.error(
            "Erro ao carregar questões:",
            err
        );

        error.value =
            err.response?.data?.message ||
            "Não foi possível carregar as questões.";
    } finally {
        loading.value = false;
    }
};

/*
|--------------------------------------------------------------------------
| RESETAR FORMULÁRIO
|--------------------------------------------------------------------------
*/

/*
|--------------------------------------------------------------------------
| GERAR EXPLICAÇÃO COM IA
|--------------------------------------------------------------------------
*/

const aiLoading = ref(false);
const aiError = ref("");
const aiNotice = ref("");

const generateExplanationWithAI = async () => {
    aiError.value = "";
    aiNotice.value = "";
    aiLoading.value = true;

    try {
        const response = await api.post(
            "/questions/explain",
            {
                statement: form.value.statement,
                difficulty: form.value.difficulty,
                options: form.value.options.map(
                    (option) => ({
                        option_letter: option.option_letter,
                        option_text: option.option_text,
                        is_correct: Boolean(option.is_correct)
                    })
                )
            }
        );

        form.value.explanation =
            response.data.explanation || "";

        aiNotice.value =
            "Explicação gerada pela IA — reveja o texto antes de guardar.";

    } catch (err) {
        aiError.value =
            err.response?.data?.message ||
            "Não foi possível gerar a explicação com a IA.";
    } finally {
        aiLoading.value = false;
    }
};


const resetForm = () => {
    aiError.value = "";
    aiNotice.value = "";

    form.value = {
        topic_id: "",
        statement: "",
        type: "multiple_choice",
        difficulty: "medium",
        explanation: "",
        marks: 1,
        status: true,

        options: [
            {
                option_letter: "A",
                option_text: "",
                is_correct: false
            },
            {
                option_letter: "B",
                option_text: "",
                is_correct: false
            },
            {
                option_letter: "C",
                option_text: "",
                is_correct: false
            },
            {
                option_letter: "D",
                option_text: "",
                is_correct: false
            }
        ]
    };

    formError.value = "";
    isEditing.value = false;
    editingId.value = null;
};

/*
|--------------------------------------------------------------------------
| ABRIR MODAL
|--------------------------------------------------------------------------
*/

const openModal = async () => {
    await nextTick();

    if (!questionModal.value) {
        return;
    }

    modalInstance =
        Modal.getOrCreateInstance(
            questionModal.value
        );

    modalInstance.show();
};

/*
|--------------------------------------------------------------------------
| FECHAR MODAL
|--------------------------------------------------------------------------
*/

const closeModal = () => {
    if (modalInstance) {
        modalInstance.hide();
    }
};

/*
|--------------------------------------------------------------------------
| NOVA QUESTÃO
|--------------------------------------------------------------------------
*/

const newQuestion = () => {
    resetForm();

    /*
    |--------------------------------------------------------------------------
    | Se existir algum tópico, seleciona o primeiro apenas visualmente.
    | O administrador pode alterar.
    |--------------------------------------------------------------------------
    */

    if (topics.value.length > 0) {
        form.value.topic_id =
            topics.value[0].id;
    }

    openModal();
};

/*
|--------------------------------------------------------------------------
| ALTERAÇÃO DO TIPO DA QUESTÃO
|--------------------------------------------------------------------------
*/

const changeQuestionType = () => {
    /*
    |--------------------------------------------------------------------------
    | VERDADEIRO / FALSO
    |--------------------------------------------------------------------------
    */

    if (form.value.type === "true_false") {
        form.value.options = [
            {
                option_letter: "A",
                option_text: "Verdadeiro",
                is_correct: false
            },
            {
                option_letter: "B",
                option_text: "Falso",
                is_correct: false
            }
        ];

        return;
    }

    /*
    |--------------------------------------------------------------------------
    | MULTIPLE CHOICE
    |--------------------------------------------------------------------------
    */

    form.value.options = [
        {
            option_letter: "A",
            option_text: "",
            is_correct: false
        },
        {
            option_letter: "B",
            option_text: "",
            is_correct: false
        },
        {
            option_letter: "C",
            option_text: "",
            is_correct: false
        },
        {
            option_letter: "D",
            option_text: "",
            is_correct: false
        }
    ];
};

/*
|--------------------------------------------------------------------------
| ADICIONAR ALTERNATIVA
|--------------------------------------------------------------------------
*/

const addOption = () => {
    if (form.value.type === "true_false") {
        return;
    }

    if (form.value.options.length >= 6) {
        return;
    }

    const index =
        form.value.options.length;

    form.value.options.push({
        option_letter:
            String.fromCharCode(65 + index),
        option_text: "",
        is_correct: false
    });
};

/*
|--------------------------------------------------------------------------
| REMOVER ALTERNATIVA
|--------------------------------------------------------------------------
*/

const removeOption = (index) => {
    if (form.value.options.length <= 2) {
        return;
    }

    form.value.options.splice(index, 1);

    /*
    |--------------------------------------------------------------------------
    | Reorganizar letras
    |--------------------------------------------------------------------------
    */

    form.value.options.forEach(
        (option, optionIndex) => {
            option.option_letter =
                String.fromCharCode(
                    65 + optionIndex
                );
        }
    );
};

/*
|--------------------------------------------------------------------------
| DEFINIR RESPOSTA CORRETA
|--------------------------------------------------------------------------
*/

const selectCorrectOption = (index) => {
    form.value.options.forEach(
        (option, optionIndex) => {
            option.is_correct =
                optionIndex === index;
        }
    );
};

/*
|--------------------------------------------------------------------------
| VALIDAR FORMULÁRIO
|--------------------------------------------------------------------------
*/

const validateForm = () => {
    formError.value = "";

    if (!form.value.topic_id) {
        formError.value =
            "Selecione o tópico da questão.";

        return false;
    }

    if (!form.value.statement.trim()) {
        formError.value =
            "Digite o enunciado da questão.";

        return false;
    }

    if (!form.value.marks || Number(form.value.marks) <= 0) {
        formError.value =
            "A cotação deve ser maior que zero.";

        return false;
    }

    if (
        !Array.isArray(form.value.options) ||
        form.value.options.length < 2
    ) {
        formError.value =
            "A questão deve possuir pelo menos duas alternativas.";

        return false;
    }

    const emptyOption =
        form.value.options.some(
            (option) =>
                !option.option_text ||
                !option.option_text.trim()
        );

    if (emptyOption) {
        formError.value =
            "Preencha todas as alternativas.";

        return false;
    }

    const correctOptions =
        form.value.options.filter(
            (option) =>
                option.is_correct === true
        );

    if (correctOptions.length !== 1) {
        formError.value =
            "Selecione exatamente uma alternativa correta.";

        return false;
    }

    return true;
};

/*
|--------------------------------------------------------------------------
| CRIAR QUESTÃO
|--------------------------------------------------------------------------
*/

const createQuestion = async () => {
    if (!validateForm()) {
        return;
    }

    saving.value = true;
    formError.value = "";

    try {
        const payload = {
            topic_id: Number(form.value.topic_id),

            statement:
                form.value.statement.trim(),

            type: form.value.type,

            difficulty:
                form.value.difficulty,

            explanation:
                form.value.explanation?.trim() ||
                null,

            marks:
                Number(form.value.marks),

            status:
                Boolean(form.value.status),

            options:
                form.value.options.map(
                    (option, index) => ({
                        option_letter:
                            option.option_letter ||
                            String.fromCharCode(
                                65 + index
                            ),

                        option_text:
                            option.option_text.trim(),

                        is_correct:
                            option.is_correct === true
                    })
                )
        };

        await api.post(
            "/questions",
            payload
        );

        closeModal();

        resetForm();

        await loadQuestions();
    } catch (err) {
        console.error(
            "Erro ao criar questão:",
            err
        );

        formError.value =
            err.response?.data?.message ||
            "Não foi possível criar a questão.";
    } finally {
        saving.value = false;
    }
};

/*
|--------------------------------------------------------------------------
| EDITAR QUESTÃO
|--------------------------------------------------------------------------
*/

const editQuestion = async (question) => {
    formError.value = "";
    error.value = "";
    aiError.value = "";
    aiNotice.value = "";

    try {
        /*
        |--------------------------------------------------------------------------
        | O endpoint /questions/:id atualmente pode não devolver
        | is_correct dependendo do controller.
        |--------------------------------------------------------------------------
        */

        const response =
            await api.get(
                `/questions/${question.id}`
            );

        const data =
            response.data.question ||
            response.data;

        isEditing.value = true;
        editingId.value = question.id;

        form.value = {
            topic_id:
                data.topic_id,

            statement:
                data.statement || "",

            type:
                data.type || "multiple_choice",

            difficulty:
                data.difficulty || "medium",

            explanation:
                data.explanation || "",

            marks:
                data.marks || 1,

            status:
                data.status ?? true,

            options:
                Array.isArray(data.options)
                    ? data.options.map(
                        (option, index) => ({
                            id: option.id,

                            option_letter:
                                option.option_letter ||
                                String.fromCharCode(
                                    65 + index
                                ),

                            option_text:
                                option.option_text ||
                                "",

                            is_correct:
                                option.is_correct === true
                        })
                    )
                    : []
        };

        /*
        |--------------------------------------------------------------------------
        | Segurança visual:
        | se for verdadeiro/falso, garantir apenas 2 opções.
        |--------------------------------------------------------------------------
        */

        if (
            form.value.type ===
            "true_false" &&
            form.value.options.length === 0
        ) {
            changeQuestionType();
        }

        await openModal();
    } catch (err) {
        console.error(
            "Erro ao carregar questão:",
            err
        );

        error.value =
            err.response?.data?.message ||
            "Não foi possível carregar a questão.";
    }
};

/*
|--------------------------------------------------------------------------
| ATUALIZAR QUESTÃO
|--------------------------------------------------------------------------
*/

const updateQuestion = async () => {
    if (!validateForm()) {
        return;
    }

    saving.value = true;
    formError.value = "";

    try {
        const payload = {
            topic_id:
                Number(form.value.topic_id),

            statement:
                form.value.statement.trim(),

            type:
                form.value.type,

            difficulty:
                form.value.difficulty,

            explanation:
                form.value.explanation?.trim() ||
                null,

            marks:
                Number(form.value.marks),

            status:
                Boolean(form.value.status),

            options:
                form.value.options.map(
                    (option, index) => ({
                        option_letter:
                            option.option_letter ||
                            String.fromCharCode(
                                65 + index
                            ),

                        option_text:
                            option.option_text.trim(),

                        is_correct:
                            option.is_correct === true
                    })
                )
        };

        await api.put(
            `/questions/${editingId.value}`,
            payload
        );

        closeModal();

        resetForm();

        await loadQuestions();
    } catch (err) {
        console.error(
            "Erro ao atualizar questão:",
            err
        );

        formError.value =
            err.response?.data?.message ||
            "Não foi possível atualizar a questão.";
    } finally {
        saving.value = false;
    }
};

/*
|--------------------------------------------------------------------------
| SALVAR
|--------------------------------------------------------------------------
*/

const saveQuestion = async () => {
    if (isEditing.value) {
        await updateQuestion();
    } else {
        await createQuestion();
    }
};

/*
|--------------------------------------------------------------------------
| ELIMINAR QUESTÃO
|--------------------------------------------------------------------------
*/

const deleteQuestion = async (question) => {
    const confirmed =
        window.confirm(
            `Tem certeza que deseja eliminar esta questão?\n\n"${question.statement}"`
        );

    if (!confirmed) {
        return;
    }

    try {
        await api.delete(
            `/questions/${question.id}`
        );

        await loadQuestions();
    } catch (err) {
        console.error(
            "Erro ao eliminar questão:",
            err
        );

        error.value =
            err.response?.data?.message ||
            "Não foi possível eliminar a questão.";
    }
};

/*
|--------------------------------------------------------------------------
| FORMATADORES
|--------------------------------------------------------------------------
*/

const questionTypeLabel = (type) => {
    if (type === "true_false") {
        return "Verdadeiro / Falso";
    }

    return "Múltipla escolha";
};

const difficultyLabel = (difficulty) => {
    const labels = {
        easy: "Fácil",
        medium: "Média",
        hard: "Difícil"
    };

    return (
        labels[difficulty] ||
        difficulty
    );
};

const difficultyClass = (difficulty) => {
    const classes = {
        easy: "bg-success-subtle text-success",
        medium: "bg-warning-subtle text-warning",
        hard: "bg-danger-subtle text-danger"
    };

    return (
        classes[difficulty] ||
        "bg-secondary-subtle text-secondary"
    );
};

const topicName = (question) => {
    return (
        question.topic?.name ||
        "Sem tópico"
    );
};

const subjectName = (question) => {
    return (
        question.topic?.subject?.name ||
        ""
    );
};

/*
|--------------------------------------------------------------------------
| INICIALIZAÇÃO
|--------------------------------------------------------------------------
*/

onMounted(async () => {
    await loadTopics();
    await loadQuestions();
});
</script>

<template>

    <!-- ============================================================
         CONTAINER
    ============================================================= -->

    <div class="container-fluid py-4">

        <!-- ========================================================
             CABEÇALHO
        ========================================================= -->

        <div
            class="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4"
        >

            <div>
                <h4 class="fw-bold mb-1">
                    Questões
                </h4>

                <p class="text-muted mb-0">
                    Gestão de questões e alternativas dos exames
                </p>
            </div>

            <button
                type="button"
                class="btn btn-primary"
                @click="newQuestion"
            >
                <i class="bi bi-plus-lg me-1"></i>
                Nova questão
            </button>

        </div>


        <!-- ========================================================
             ERRO GERAL
        ========================================================= -->

        <div
            v-if="error"
            class="alert alert-danger alert-dismissible fade show"
            role="alert"
        >
            <i class="bi bi-exclamation-triangle me-2"></i>

            {{ error }}

            <button
                type="button"
                class="btn-close"
                @click="error = ''"
            ></button>
        </div>


        <!-- ========================================================
             FILTROS
        ========================================================= -->

        <div class="card border-0 shadow-sm mb-4">

            <div class="card-body">

                <div class="row g-3">

                    <!-- TÓPICO -->

                    <div class="col-md-3">

                        <label class="form-label fw-semibold">
                            Tópico
                        </label>

                        <select
                            v-model="selectedTopic"
                            class="form-select"
                        >
                            <option value="">
                                Todos os tópicos
                            </option>

                            <option
                                v-for="topic in topics"
                                :key="topic.id"
                                :value="topic.id"
                            >
                                {{ topic.name }}
                            </option>

                        </select>

                    </div>


                    <!-- TIPO -->

                    <div class="col-md-2">

                        <label class="form-label fw-semibold">
                            Tipo
                        </label>

                        <select
                            v-model="selectedType"
                            class="form-select"
                        >

                            <option value="">
                                Todos
                            </option>

                            <option value="multiple_choice">
                                Múltipla escolha
                            </option>

                            <option value="true_false">
                                Verdadeiro / Falso
                            </option>

                        </select>

                    </div>


                    <!-- DIFICULDADE -->

                    <div class="col-md-2">

                        <label class="form-label fw-semibold">
                            Dificuldade
                        </label>

                        <select
                            v-model="selectedDifficulty"
                            class="form-select"
                        >

                            <option value="">
                                Todas
                            </option>

                            <option value="easy">
                                Fácil
                            </option>

                            <option value="medium">
                                Média
                            </option>

                            <option value="hard">
                                Difícil
                            </option>

                        </select>

                    </div>


                    <!-- ESTADO -->

                    <div class="col-md-2">

                        <label class="form-label fw-semibold">
                            Estado
                        </label>

                        <select
                            v-model="selectedStatus"
                            class="form-select"
                        >

                            <option value="">
                                Todos
                            </option>

                            <option value="true">
                                Ativas
                            </option>

                            <option value="false">
                                Inativas
                            </option>

                        </select>

                    </div>


                    <!-- PESQUISA -->

                    <div class="col-md-3">

                        <label class="form-label fw-semibold">
                            Pesquisar
                        </label>

                        <div class="input-group">

                            <span class="input-group-text">
                                <i class="bi bi-search"></i>
                            </span>

                            <input
                                v-model="search"
                                type="text"
                                class="form-control"
                                placeholder="Pesquisar questão..."
                            />

                        </div>

                    </div>

                </div>

            </div>

        </div>


        <!-- ========================================================
             RESUMO
        ========================================================= -->

        <div class="row g-3 mb-4">

            <div class="col-md-4">

                <div class="card border-0 shadow-sm">

                    <div class="card-body d-flex align-items-center">

                        <div
                            class="rounded-circle bg-primary-subtle text-primary p-3 me-3"
                        >
                            <i class="bi bi-question-circle fs-4"></i>
                        </div>

                        <div>
                            <small class="text-muted">
                                Total de questões
                            </small>

                            <h4 class="fw-bold mb-0">
                                {{ filteredQuestions.length }}
                            </h4>
                        </div>

                    </div>

                </div>

            </div>

            <div class="col-md-4">

                <div class="card border-0 shadow-sm">

                    <div class="card-body d-flex align-items-center">

                        <div
                            class="rounded-circle bg-success-subtle text-success p-3 me-3"
                        >
                            <i class="bi bi-check-circle fs-4"></i>
                        </div>

                        <div>
                            <small class="text-muted">
                                Questões ativas
                            </small>

                            <h4 class="fw-bold mb-0">

                                {{
                                    filteredQuestions.filter(
                                        question =>
                                            question.status === true ||
                                            question.status === 1
                                    ).length
                                }}

                            </h4>
                        </div>

                    </div>

                </div>

            </div>

            <div class="col-md-4">

                <div class="card border-0 shadow-sm">

                    <div class="card-body d-flex align-items-center">

                        <div
                            class="rounded-circle bg-warning-subtle text-warning p-3 me-3"
                        >
                            <i class="bi bi-list-check fs-4"></i>
                        </div>

                        <div>
                            <small class="text-muted">
                                Tópicos
                            </small>

                            <h4 class="fw-bold mb-0">
                                {{ topics.length }}
                            </h4>
                        </div>

                    </div>

                </div>

            </div>

        </div>


        <!-- ========================================================
             TABELA
        ========================================================= -->

        <div class="card border-0 shadow-sm">

            <div class="card-body p-0">

                <!-- LOADING -->

                <div
                    v-if="loading"
                    class="text-center py-5"
                >
                    <div
                        class="spinner-border text-primary"
                        role="status"
                    ></div>

                    <p class="text-muted mt-3 mb-0">
                        Carregando questões...
                    </p>
                </div>


                <!-- TABELA -->

                <div
                    v-else-if="filteredQuestions.length"
                    class="table-responsive"
                >

                    <table
                        class="table table-hover align-middle mb-0"
                    >

                        <thead class="table-light">

                            <tr>

                                <th class="ps-4">
                                    #
                                </th>

                                <th>
                                    Questão
                                </th>

                                <th>
                                    Tópico
                                </th>

                                <th>
                                    Tipo
                                </th>

                                <th>
                                    Dificuldade
                                </th>

                                <th>
                                    Pontos
                                </th>

                                <th>
                                    Estado
                                </th>

                                <th class="text-end pe-4">
                                    Ações
                                </th>

                            </tr>

                        </thead>

                        <tbody>

                            <tr
                                v-for="(question, index) in filteredQuestions"
                                :key="question.id"
                            >

                                <td class="ps-4 text-muted">
                                    {{ index + 1 }}
                                </td>


                                <!-- QUESTÃO -->

                                <td>

                                    <div
                                        class="fw-semibold question-text"
                                    >
                                        {{ question.statement }}
                                    </div>

                                    <small
                                        v-if="subjectName(question)"
                                        class="text-muted"
                                    >
                                        <i class="bi bi-book me-1"></i>
                                        {{ subjectName(question) }}
                                    </small>

                                </td>


                                <!-- TÓPICO -->

                                <td>

                                    <span
                                        class="badge bg-light text-dark border"
                                    >
                                        {{ topicName(question) }}
                                    </span>

                                </td>


                                <!-- TIPO -->

                                <td>

                                    <span
                                        class="badge bg-primary-subtle text-primary"
                                    >
                                        {{
                                            questionTypeLabel(
                                                question.type
                                            )
                                        }}
                                    </span>

                                </td>


                                <!-- DIFICULDADE -->

                                <td>

                                    <span
                                        class="badge"
                                        :class="
                                            difficultyClass(
                                                question.difficulty
                                            )
                                        "
                                    >
                                        {{
                                            difficultyLabel(
                                                question.difficulty
                                            )
                                        }}
                                    </span>

                                </td>


                                <!-- PONTOS -->

                                <td>

                                    <strong>
                                        {{ question.marks }}
                                    </strong>

                                </td>


                                <!-- ESTADO -->

                                <td>

                                    <span
                                        v-if="
                                            question.status === true ||
                                            question.status === 1
                                        "
                                        class="badge bg-success"
                                    >
                                        Ativa
                                    </span>

                                    <span
                                        v-else
                                        class="badge bg-secondary"
                                    >
                                        Inativa
                                    </span>

                                </td>


                                <!-- AÇÕES -->

                                <td class="text-end pe-4">

                                    <div
                                        class="btn-group"
                                        role="group"
                                    >

                                        <button
                                            type="button"
                                            class="btn btn-sm btn-outline-primary"
                                            title="Editar"
                                            @click="
                                                editQuestion(
                                                    question
                                                )
                                            "
                                        >
                                            <i class="bi bi-pencil"></i>
                                        </button>

                                        <button
                                            type="button"
                                            class="btn btn-sm btn-outline-danger"
                                            title="Eliminar"
                                            @click="
                                                deleteQuestion(
                                                    question
                                                )
                                            "
                                        >
                                            <i class="bi bi-trash"></i>
                                        </button>

                                    </div>

                                </td>

                            </tr>

                        </tbody>

                    </table>

                </div>


                <!-- SEM RESULTADOS -->

                <div
                    v-else
                    class="text-center py-5"
                >

                    <div
                        class="mb-3 text-muted"
                    >
                        <i
                            class="bi bi-question-circle"
                            style="font-size: 3rem;"
                        ></i>
                    </div>

                    <h5 class="fw-semibold">
                        Nenhuma questão encontrada
                    </h5>

                    <p class="text-muted mb-3">
                        Ainda não existem questões que correspondam aos filtros.
                    </p>

                    <button
                        type="button"
                        class="btn btn-primary"
                        @click="newQuestion"
                    >
                        <i class="bi bi-plus-lg me-1"></i>
                        Criar primeira questão
                    </button>

                </div>

            </div>

        </div>

    </div>


    <!-- ============================================================
         MODAL
    ============================================================= -->

    <div
        ref="questionModal"
        class="modal fade"
        tabindex="-1"
        aria-hidden="true"
    >

        <div
            class="modal-dialog modal-xl modal-dialog-scrollable"
        >

            <div class="modal-content">

                <!-- CABEÇALHO -->

                <div class="modal-header">

                    <div>

                        <h5 class="modal-title fw-bold">

                            <i
                                class="bi bi-question-circle me-2"
                            ></i>

                            {{
                                isEditing
                                    ? "Editar questão"
                                    : "Nova questão"
                            }}

                        </h5>

                        <small class="text-muted">
                            Configure o enunciado e as alternativas
                        </small>

                    </div>

                    <button
                        type="button"
                        class="btn-close"
                        data-bs-dismiss="modal"
                    ></button>

                </div>


                <!-- CORPO -->

                <div class="modal-body">

                    <!-- ERRO DO FORM -->

                    <div
                        v-if="formError"
                        class="alert alert-danger"
                    >
                        <i
                            class="bi bi-exclamation-triangle me-2"
                        ></i>

                        {{ formError }}
                    </div>


                    <div class="row g-4">

                        <!-- =================================================
                             CONFIGURAÇÕES
                        ================================================== -->

                        <div class="col-lg-4">

                            <div class="card bg-light border-0">

                                <div class="card-body">

                                    <h6
                                        class="fw-bold mb-3"
                                    >
                                        Configuração
                                    </h6>


                                    <!-- TÓPICO -->

                                    <div class="mb-3">

                                        <label
                                            class="form-label fw-semibold"
                                        >
                                            Tópico
                                            <span class="text-danger">
                                                *
                                            </span>
                                        </label>

                                        <select
                                            v-model="
                                                form.topic_id
                                            "
                                            class="form-select"
                                        >

                                            <option value="">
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

                                    </div>


                                    <!-- TIPO -->

                                    <div class="mb-3">

                                        <label
                                            class="form-label fw-semibold"
                                        >
                                            Tipo
                                        </label>

                                        <select
                                            v-model="form.type"
                                            class="form-select"
                                            @change="
                                                changeQuestionType
                                            "
                                        >

                                            <option
                                                value="multiple_choice"
                                            >
                                                Múltipla escolha
                                            </option>

                                            <option
                                                value="true_false"
                                            >
                                                Verdadeiro / Falso
                                            </option>

                                        </select>

                                    </div>


                                    <!-- DIFICULDADE -->

                                    <div class="mb-3">

                                        <label
                                            class="form-label fw-semibold"
                                        >
                                            Dificuldade
                                        </label>

                                        <select
                                            v-model="
                                                form.difficulty
                                            "
                                            class="form-select"
                                        >

                                            <option value="easy">
                                                Fácil
                                            </option>

                                            <option value="medium">
                                                Média
                                            </option>

                                            <option value="hard">
                                                Difícil
                                            </option>

                                        </select>

                                    </div>


                                    <!-- COTAÇÃO -->

                                    <div class="mb-3">

                                        <label
                                            class="form-label fw-semibold"
                                        >
                                            Cotação
                                        </label>

                                        <div
                                            class="input-group"
                                        >

                                            <input
                                                v-model.number="
                                                    form.marks
                                                "
                                                type="number"
                                                min="0.01"
                                                step="0.01"
                                                class="form-control"
                                            />

                                            <span
                                                class="input-group-text"
                                            >
                                                pts
                                            </span>

                                        </div>

                                    </div>


                                    <!-- ESTADO -->

                                    <div class="form-check form-switch">

                                        <input
                                            id="questionStatus"
                                            v-model="
                                                form.status
                                            "
                                            class="form-check-input"
                                            type="checkbox"
                                        />

                                        <label
                                            for="questionStatus"
                                            class="form-check-label"
                                        >
                                            Questão ativa
                                        </label>

                                    </div>

                                </div>

                            </div>

                        </div>


                        <!-- =================================================
                             ENUNCIADO
                        ================================================== -->

                        <div class="col-lg-8">

                            <div class="mb-4">

                                <label
                                    class="form-label fw-semibold"
                                >
                                    Enunciado da questão
                                    <span class="text-danger">
                                        *
                                    </span>
                                </label>

                                <textarea
                                    v-model="
                                        form.statement
                                    "
                                    class="form-control"
                                    rows="5"
                                    placeholder="Digite aqui o enunciado da questão..."
                                ></textarea>

                            </div>


                            <!-- =================================================
                                 ALTERNATIVAS
                            ================================================== -->

                            <div>

                                <div
                                    class="d-flex justify-content-between align-items-center mb-3"
                                >

                                    <div>

                                        <h6
                                            class="fw-bold mb-1"
                                        >
                                            Alternativas
                                        </h6>

                                        <small
                                            class="text-muted"
                                        >
                                            Selecione apenas uma resposta correta.
                                        </small>

                                    </div>

                                    <button
                                        v-if="
                                            form.type ===
                                            'multiple_choice'
                                        "
                                        type="button"
                                        class="btn btn-sm btn-outline-primary"
                                        @click="addOption"
                                        :disabled="
                                            form.options.length >= 6
                                        "
                                    >
                                        <i
                                            class="bi bi-plus-lg me-1"
                                        ></i>
                                        Adicionar
                                    </button>

                                </div>


                                <!-- ALTERNATIVAS -->

                                <div
                                    v-for="(
                                        option, index
                                    ) in form.options"
                                    :key="index"
                                    class="card mb-3 border"
                                    :class="{
                                        'border-success':
                                            option.is_correct
                                    }"
                                >

                                    <div
                                        class="card-body"
                                    >

                                        <div
                                            class="d-flex align-items-start gap-3"
                                        >

                                            <!-- LETRA -->

                                            <div
                                                class="rounded-circle bg-light border d-flex align-items-center justify-content-center fw-bold flex-shrink-0"
                                                style="
                                                    width: 40px;
                                                    height: 40px;
                                                "
                                            >
                                                {{
                                                    option.option_letter
                                                }}
                                            </div>


                                            <!-- TEXTO -->

                                            <div
                                                class="flex-grow-1"
                                            >

                                                <label
                                                    class="form-label fw-semibold"
                                                >
                                                    Alternativa
                                                    {{
                                                        option.option_letter
                                                    }}
                                                </label>

                                                <input
                                                    v-model="
                                                        option.option_text
                                                    "
                                                    type="text"
                                                    class="form-control"
                                                    :placeholder="
                                                        `Texto da alternativa ${option.option_letter}`
                                                    "
                                                    :readonly="
                                                        form.type ===
                                                        'true_false'
                                                    "
                                                />

                                            </div>


                                            <!-- CORRETA -->

                                            <div
                                                class="text-center"
                                                style="min-width: 90px;"
                                            >

                                                <label
                                                    class="form-label fw-semibold d-block"
                                                >
                                                    Correta
                                                </label>

                                                <input
                                                    type="radio"
                                                    class="form-check-input"
                                                    :name="
                                                        `correct-option-${editingId || 'new'}`
                                                    "
                                                    :checked="
                                                        option.is_correct
                                                    "
                                                    @change="
                                                        selectCorrectOption(
                                                            index
                                                        )
                                                    "
                                                />

                                            </div>


                                            <!-- REMOVER -->

                                            <div
                                                v-if="
                                                    form.type ===
                                                        'multiple_choice' &&
                                                    form.options.length >
                                                        2
                                                "
                                                class="pt-4"
                                            >

                                                <button
                                                    type="button"
                                                    class="btn btn-sm btn-outline-danger"
                                                    title="Remover alternativa"
                                                    @click="
                                                        removeOption(
                                                            index
                                                        )
                                                    "
                                                >
                                                    <i
                                                        class="bi bi-trash"
                                                    ></i>
                                                </button>

                                            </div>

                                        </div>

                                    </div>

                                </div>

                            </div>


                            <!-- =================================================
                                 EXPLICAÇÃO
                            ================================================== -->

                            <div class="mt-4">

                                <div
                                    class="d-flex justify-content-between align-items-center"
                                >
                                    <label
                                        class="form-label fw-semibold mb-0"
                                    >
                                        Explicação da resposta
                                    </label>

                                    <button
                                        type="button"
                                        class="btn btn-sm btn-outline-primary"
                                        :disabled="aiLoading"
                                        @click="generateExplanationWithAI"
                                    >
                                        <i class="bi bi-stars me-1"></i>
                                        <span v-if="aiLoading">A gerar…</span>
                                        <span v-else>Gerar com IA</span>
                                    </button>
                                </div>

                                <div
                                    v-if="aiError"
                                    class="alert alert-warning py-2 mt-2 mb-0"
                                    role="alert"
                                >
                                    <i class="bi bi-exclamation-triangle me-1"></i>
                                    {{ aiError }}
                                </div>

                                <div
                                    v-else-if="aiNotice"
                                    class="alert alert-info py-2 mt-2 mb-0"
                                >
                                    <i class="bi bi-stars me-1"></i>
                                    {{ aiNotice }}
                                </div>

                                <textarea
                                    v-model="
                                        form.explanation
                                    "
                                    class="form-control"
                                    rows="4"
                                    placeholder="Explique por que a resposta correta é a certa..."
                                ></textarea>

                                <small class="text-muted">
                                    Esta explicação poderá ser apresentada ao estudante depois da resposta.
                                </small>

                            </div>

                        </div>

                    </div>

                </div>


                <!-- RODAPÉ -->

                <div class="modal-footer">

                    <button
                        type="button"
                        class="btn btn-secondary"
                        data-bs-dismiss="modal"
                        :disabled="saving"
                    >
                        Cancelar
                    </button>

                    <button
                        type="button"
                        class="btn btn-primary"
                        @click="saveQuestion"
                        :disabled="saving"
                    >

                        <span
                            v-if="saving"
                            class="spinner-border spinner-border-sm me-2"
                        ></span>

                        <i
                            v-else
                            class="bi bi-check-lg me-1"
                        ></i>

                        {{
                            saving
                                ? "Salvando..."
                                : isEditing
                                    ? "Atualizar questão"
                                    : "Salvar questão"
                        }}

                    </button>

                </div>

            </div>

        </div>

    </div>

</template>

<style scoped>
.question-text {
    max-width: 380px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.card {
    transition: all 0.2s ease;
}

.table > :not(caption) > * > * {
    padding-top: 0.85rem;
    padding-bottom: 0.85rem;
}

.modal-body {
    background-color: #fff;
}

.form-control:focus,
.form-select:focus {
    box-shadow: 0 0 0 0.15rem rgba(13, 110, 253, 0.15);
}

.form-check-input {
    cursor: pointer;
}

.form-check-input:checked {
    background-color: #198754;
    border-color: #198754;
}
</style>

