
<template>
    <div class="container-fluid py-4">

        <!-- ==========================================
             CABEÇALHO
        =========================================== -->
        <div class="d-flex justify-content-between align-items-center mb-4">

            <div>
                <h4 class="mb-1">
                    <i class="bi bi-list-nested me-2"></i>
                    Tópicos
                </h4>

                <p class="text-muted mb-0">
                    Gerencie os tópicos associados às disciplinas.
                </p>
            </div>

            <button
                class="btn btn-primary"
                @click="openCreateModal"
            >
                <i class="bi bi-plus-lg me-2"></i>
                Novo Tópico
            </button>

        </div>


        <!-- ==========================================
             ALERTA DE ERRO
        =========================================== -->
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


        <!-- ==========================================
             CARD PRINCIPAL
        =========================================== -->
        <div class="card border-0 shadow-sm">

            <!-- CARD HEADER -->
            <div class="card-header bg-white border-0 py-3">

                <div class="row g-3 align-items-center">

                    <!-- FILTRO DISCIPLINA -->
                    <div class="col-md-4">

                        <select
                            v-model="selectedSubject"
                            class="form-select"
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


                    <!-- PESQUISA -->
                    <div class="col-md-5">

                        <div class="input-group">

                            <span class="input-group-text bg-white">
                                <i class="bi bi-search"></i>
                            </span>

                            <input
                                v-model="search"
                                type="text"
                                class="form-control"
                                placeholder="Pesquisar tópico..."
                            >

                        </div>

                    </div>


                    <!-- TOTAL -->
                    <div class="col-md-3 text-md-end">

                        <span class="text-muted">

                            Total:

                            <strong>
                                {{ filteredTopics.length }}
                            </strong>

                            tópicos

                        </span>

                    </div>

                </div>

            </div>


            <!-- ==========================================
                 TABELA
            =========================================== -->
            <div class="card-body p-0">

                <div class="table-responsive">

                    <table class="table table-hover align-middle mb-0">

                        <thead class="table-light">

                            <tr>

                                <th class="ps-4">
                                    #
                                </th>

                                <th>
                                    Tópico
                                </th>

                                <th>
                                    Disciplina
                                </th>

                                <th>
                                    Slug
                                </th>

                                <th>
                                    Descrição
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

                            <!-- CARREGANDO -->
                            <tr v-if="loading">

                                <td
                                    colspan="7"
                                    class="text-center py-5"
                                >

                                    <div
                                        class="spinner-border text-primary"
                                        role="status"
                                    ></div>

                                    <div class="text-muted mt-2">
                                        Carregando tópicos...
                                    </div>

                                </td>

                            </tr>


                            <!-- SEM RESULTADOS -->
                            <tr
                                v-else-if="filteredTopics.length === 0"
                            >

                                <td
                                    colspan="7"
                                    class="text-center py-5"
                                >

                                    <i
                                        class="bi bi-list-nested display-5 text-muted"
                                    ></i>

                                    <p class="text-muted mt-3 mb-0">
                                        Nenhum tópico encontrado.
                                    </p>

                                </td>

                            </tr>


                            <!-- TÓPICOS -->
                            <tr
                                v-for="(topic, index) in filteredTopics"
                                :key="topic.id"
                            >

                                <!-- NÚMERO -->
                                <td class="ps-4">
                                    {{ index + 1 }}
                                </td>


                                <!-- NOME -->
                                <td>

                                    <div class="fw-semibold">
                                        {{ topic.name }}
                                    </div>

                                </td>


                                <!-- DISCIPLINA -->
                                <td>

                                    <span
                                        v-if="topic.subject"
                                        class="badge bg-light text-dark"
                                    >
                                        {{ topic.subject.name }}
                                    </span>

                                    <span
                                        v-else
                                        class="text-muted"
                                    >
                                        Sem disciplina
                                    </span>

                                </td>


                                <!-- SLUG -->
                                <td>

                                    <code>
                                        {{ topic.slug }}
                                    </code>

                                </td>


                                <!-- DESCRIÇÃO -->
                                <td>

                                    <span
                                        v-if="topic.description"
                                        class="text-muted"
                                    >
                                        {{ truncate(topic.description) }}
                                    </span>

                                    <span
                                        v-else
                                        class="text-muted fst-italic"
                                    >
                                        Sem descrição
                                    </span>

                                </td>


                                <!-- ESTADO -->
                                <td>

                                    <span
                                        v-if="topic.status"
                                        class="badge bg-success"
                                    >
                                        Ativo
                                    </span>

                                    <span
                                        v-else
                                        class="badge bg-secondary"
                                    >
                                        Inativo
                                    </span>

                                </td>


                                <!-- AÇÕES -->
                                <td class="text-end pe-4">

                                    <button
                                        class="btn btn-sm btn-outline-primary me-2"
                                        title="Editar"
                                        @click="openEditModal(topic)"
                                    >
                                        <i class="bi bi-pencil"></i>
                                    </button>


                                    <button
                                        class="btn btn-sm btn-outline-danger"
                                        title="Eliminar"
                                        @click="deleteTopic(topic)"
                                    >
                                        <i class="bi bi-trash"></i>
                                    </button>

                                </td>

                            </tr>

                        </tbody>

                    </table>

                </div>

            </div>

        </div>


        <!-- ==========================================
             MODAL CRIAR / EDITAR
        =========================================== -->
        <div
            ref="modalElement"
            class="modal fade"
            id="topicModal"
            tabindex="-1"
            aria-hidden="true"
        >

            <div class="modal-dialog modal-lg modal-dialog-centered">

                <div class="modal-content">

                    <!-- MODAL HEADER -->
                    <div class="modal-header">

                        <h5 class="modal-title">

                            <i class="bi bi-list-nested me-2"></i>

                            {{ isEditing
                                ? "Editar Tópico"
                                : "Novo Tópico"
                            }}

                        </h5>

                        <button
                            type="button"
                            class="btn-close"
                            data-bs-dismiss="modal"
                        ></button>

                    </div>


                    <!-- MODAL BODY -->
                    <div class="modal-body">

                        <form @submit.prevent="saveTopic">

                            <!-- DISCIPLINA -->
                            <div class="mb-3">

                                <label class="form-label">

                                    Disciplina

                                    <span class="text-danger">
                                        *
                                    </span>

                                </label>

                                <select
                                    v-model="form.subject_id"
                                    class="form-select"
                                    required
                                >

                                    <option value="">
                                        Selecione a disciplina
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


                            <!-- NOME -->
                            <div class="mb-3">

                                <label class="form-label">

                                    Nome do tópico

                                    <span class="text-danger">
                                        *
                                    </span>

                                </label>

                                <input
                                    v-model="form.name"
                                    type="text"
                                    class="form-control"
                                    placeholder="Ex.: Álgebra"
                                    required
                                    @input="generateSlug"
                                >

                            </div>


                            <!-- SLUG -->
                            <div class="mb-3">

                                <label class="form-label">

                                    Slug

                                    <span class="text-danger">
                                        *
                                    </span>

                                </label>

                                <input
                                    v-model="form.slug"
                                    type="text"
                                    class="form-control"
                                    placeholder="Ex.: algebra"
                                    required
                                >

                                <small class="text-muted">
                                    Identificador utilizado internamente no sistema.
                                </small>

                            </div>


                            <!-- DESCRIÇÃO -->
                            <div class="mb-3">

                                <label class="form-label">
                                    Descrição
                                </label>

                                <textarea
                                    v-model="form.description"
                                    class="form-control"
                                    rows="4"
                                    placeholder="Descrição do tópico..."
                                ></textarea>

                            </div>


                            <!-- STATUS -->
                            <div class="form-check form-switch mb-3">

                                <input
                                    v-model="form.status"
                                    class="form-check-input"
                                    type="checkbox"
                                    id="topicStatus"
                                >

                                <label
                                    class="form-check-label"
                                    for="topicStatus"
                                >
                                    Tópico ativo
                                </label>

                            </div>


                            <!-- ERRO DO FORMULÁRIO -->
                            <div
                                v-if="formError"
                                class="alert alert-danger"
                            >

                                <i
                                    class="bi bi-exclamation-triangle me-2"
                                ></i>

                                {{ formError }}

                            </div>


                            <!-- BOTÕES -->
                            <div class="d-flex justify-content-end gap-2">

                                <button
                                    type="button"
                                    class="btn btn-secondary"
                                    data-bs-dismiss="modal"
                                >
                                    Cancelar
                                </button>


                                <button
                                    type="submit"
                                    class="btn btn-primary"
                                    :disabled="saving"
                                >

                                    <span
                                        v-if="saving"
                                        class="spinner-border spinner-border-sm me-2"
                                    ></span>

                                    <i
                                        v-else
                                        class="bi bi-check-lg me-2"
                                    ></i>

                                    {{ saving
                                        ? "Salvando..."
                                        : isEditing
                                            ? "Atualizar"
                                            : "Salvar"
                                    }}

                                </button>

                            </div>

                        </form>

                    </div>

                </div>

            </div>

        </div>

    </div>
</template>


<script setup>

import {
    ref,
    computed,
    onMounted
} from "vue";

import api from "../services/api";

import { Modal } from "bootstrap";


// ==========================================
// ESTADOS
// ==========================================

const topics = ref([]);

const subjects = ref([]);

const loading = ref(false);

const saving = ref(false);

const error = ref("");

const formError = ref("");

const search = ref("");

const selectedSubject = ref("");

const isEditing = ref(false);

const editingId = ref(null);


// ==========================================
// FORMULÁRIO
// ==========================================

const form = ref({

    subject_id: "",

    name: "",

    slug: "",

    description: "",

    status: true

});


// ==========================================
// MODAL
// ==========================================

const modalElement = ref(null);

let topicModal = null;


// ==========================================
// TÓPICOS FILTRADOS
// ==========================================

const filteredTopics = computed(() => {

    let result = [...topics.value];


    // FILTRO POR DISCIPLINA

    if (selectedSubject.value) {

        result = result.filter(
            topic =>
                Number(topic.subject_id) ===
                Number(selectedSubject.value)
        );

    }


    // PESQUISA

    const term = search.value
        .toLowerCase()
        .trim();


    if (!term) {

        return result;

    }


    return result.filter(topic => {

        return (

            topic.name
                ?.toLowerCase()
                .includes(term)

            ||

            topic.slug
                ?.toLowerCase()
                .includes(term)

            ||

            topic.description
                ?.toLowerCase()
                .includes(term)

            ||

            topic.subject?.name
                ?.toLowerCase()
                .includes(term)

        );

    });

});


// ==========================================
// CARREGAR DISCIPLINAS
// ==========================================

const loadSubjects = async () => {

    try {

        const response =
            await api.get("/subjects");

        subjects.value =
            response.data.subjects || [];

    } catch (err) {

        console.error(
            "Erro ao carregar disciplinas:",
            err
        );

        error.value =
            err.response?.data?.message ||
            "Erro ao carregar disciplinas.";

    }

};


// ==========================================
// CARREGAR TÓPICOS
// ==========================================

const loadTopics = async () => {

    loading.value = true;

    error.value = "";

    try {

        let response;


        // Se uma disciplina estiver selecionada,
        // usamos o endpoint específico.

        if (selectedSubject.value) {

            response = await api.get(
                `/topics/subject/${selectedSubject.value}`
            );

        } else {

            response = await api.get(
                "/topics"
            );

        }


        topics.value =
            response.data.topics || [];

    } catch (err) {

        console.error(
            "Erro ao carregar tópicos:",
            err
        );

        error.value =
            err.response?.data?.message ||
            "Erro ao carregar tópicos.";

    } finally {

        loading.value = false;

    }

};


// ==========================================
// ALTERAR FILTRO DE DISCIPLINA
// ==========================================

const changeSubject = async () => {

    await loadTopics();

};


// ==========================================
// GERAR SLUG
// ==========================================

const generateSlug = () => {

    if (isEditing.value) {

        return;

    }


    form.value.slug =
        form.value.name

            .toLowerCase()

            .normalize("NFD")

            .replace(/[\u0300-\u036f]/g, "")

            .replace(/[^a-z0-9\s-]/g, "")

            .trim()

            .replace(/\s+/g, "-")

            .replace(/-+/g, "-");

};


// ==========================================
// RESET FORM
// ==========================================

const resetForm = () => {

    form.value = {

        subject_id: "",

        name: "",

        slug: "",

        description: "",

        status: true

    };


    editingId.value = null;

    isEditing.value = false;

    formError.value = "";

};


// ==========================================
// ABRIR MODAL PARA CRIAR
// ==========================================

const openCreateModal = () => {

    resetForm();


    // Se o administrador já filtrou
    // por uma disciplina, usamos essa disciplina
    // automaticamente no formulário.

    if (selectedSubject.value) {

        form.value.subject_id =
            selectedSubject.value;

    }


    if (!topicModal) {

        topicModal =
            new Modal(
                modalElement.value
            );

    }


    topicModal.show();

};


// ==========================================
// ABRIR MODAL PARA EDITAR
// ==========================================

const openEditModal = (topic) => {

    isEditing.value = true;

    editingId.value = topic.id;


    form.value = {

        subject_id:
            topic.subject_id || "",

        name:
            topic.name || "",

        slug:
            topic.slug || "",

        description:
            topic.description || "",

        status:
            topic.status !== false

    };


    formError.value = "";


    if (!topicModal) {

        topicModal =
            new Modal(
                modalElement.value
            );

    }


    topicModal.show();

};


// ==========================================
// SALVAR TÓPICO
// ==========================================

const saveTopic = async () => {

    saving.value = true;

    formError.value = "";


    try {

        const data = {

            subject_id:
                Number(form.value.subject_id),

            name:
                form.value.name.trim(),

            slug:
                form.value.slug.trim(),

            description:
                form.value.description.trim(),

            status:
                form.value.status

        };


        // VALIDAÇÕES

        if (!data.subject_id) {

            throw new Error(
                "Selecione uma disciplina."
            );

        }


        if (!data.name) {

            throw new Error(
                "Informe o nome do tópico."
            );

        }


        if (!data.slug) {

            throw new Error(
                "Informe o slug do tópico."
            );

        }


        // EDITAR

        if (isEditing.value) {

            await api.put(
                `/topics/${editingId.value}`,
                data
            );

        }

        // CRIAR

        else {

            await api.post(
                "/topics",
                data
            );

        }


        // ATUALIZAR LISTA

        await loadTopics();


        // FECHAR MODAL

        if (topicModal) {

            topicModal.hide();

        }


        resetForm();

    } catch (err) {

        console.error(
            "Erro ao salvar tópico:",
            err
        );

        formError.value =
            err.response?.data?.message ||
            err.message ||
            "Erro ao salvar tópico.";

    } finally {

        saving.value = false;

    }

};


// ==========================================
// ELIMINAR TÓPICO
// ==========================================

const deleteTopic = async (topic) => {

    const confirmed =
        confirm(
            `Tem certeza que deseja eliminar o tópico "${topic.name}"?`
        );


    if (!confirmed) {

        return;

    }


    error.value = "";


    try {

        await api.delete(
            `/topics/${topic.id}`
        );


        await loadTopics();

    } catch (err) {

        console.error(
            "Erro ao eliminar tópico:",
            err
        );

        error.value =
            err.response?.data?.message ||
            "Erro ao eliminar tópico.";

    }

};


// ==========================================
// TRUNCAR DESCRIÇÃO
// ==========================================

const truncate = (
    text,
    length = 70
) => {

    if (!text) {

        return "";

    }


    if (text.length <= length) {

        return text;

    }


    return (
        text.substring(
            0,
            length
        ) + "..."
    );

};


// ==========================================
// INICIALIZAÇÃO
// ==========================================

onMounted(async () => {

    await loadSubjects();

    await loadTopics();

});

</script>

