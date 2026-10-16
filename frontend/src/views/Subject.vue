<template>
    <div class="container-fluid py-4">

        <!-- ==========================================
             CABEÇALHO
        =========================================== -->
        <div class="d-flex justify-content-between align-items-center mb-4">

            <div>
                <h4 class="mb-1">
                    <i class="bi bi-book me-2"></i>
                    Disciplinas
                </h4>

                <p class="text-muted mb-0">
                    Gerencie as disciplinas disponíveis na plataforma.
                </p>
            </div>

            <button
                class="btn btn-primary"
                @click="openCreateModal"
            >
                <i class="bi bi-plus-lg me-2"></i>
                Nova Disciplina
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

                    <!-- PESQUISA -->
                    <div class="col-md-6">

                        <div class="input-group">

                            <span class="input-group-text bg-white">
                                <i class="bi bi-search"></i>
                            </span>

                            <input
                                v-model="search"
                                type="text"
                                class="form-control"
                                placeholder="Pesquisar disciplina..."
                            >

                        </div>

                    </div>


                    <!-- TOTAL -->
                    <div class="col-md-6 text-md-end">

                        <span class="text-muted">
                            Total:
                            <strong>{{ filteredSubjects.length }}</strong>
                            disciplinas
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
                                    colspan="6"
                                    class="text-center py-5"
                                >

                                    <div
                                        class="spinner-border text-primary"
                                        role="status"
                                    ></div>

                                    <div class="text-muted mt-2">
                                        Carregando disciplinas...
                                    </div>

                                </td>

                            </tr>


                            <!-- SEM RESULTADOS -->
                            <tr v-else-if="filteredSubjects.length === 0">

                                <td
                                    colspan="6"
                                    class="text-center py-5"
                                >

                                    <i
                                        class="bi bi-book display-5 text-muted"
                                    ></i>

                                    <p class="text-muted mt-3 mb-0">
                                        Nenhuma disciplina encontrada.
                                    </p>

                                </td>

                            </tr>


                            <!-- DISCIPLINAS -->
                            <tr
                                v-for="(subject, index) in filteredSubjects"
                                :key="subject.id"
                            >

                                <td class="ps-4">
                                    {{ index + 1 }}
                                </td>


                                <!-- NOME -->
                                <td>

                                    <div class="fw-semibold">
                                        {{ subject.name }}
                                    </div>

                                </td>


                                <!-- SLUG -->
                                <td>

                                    <code>
                                        {{ subject.slug }}
                                    </code>

                                </td>


                                <!-- DESCRIÇÃO -->
                                <td>

                                    <span
                                        v-if="subject.description"
                                        class="text-muted"
                                    >
                                        {{ truncate(subject.description) }}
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
                                        v-if="subject.status"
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

                                    <button
                                        class="btn btn-sm btn-outline-primary me-2"
                                        title="Editar"
                                        @click="openEditModal(subject)"
                                    >
                                        <i class="bi bi-pencil"></i>
                                    </button>


                                    <button
                                        class="btn btn-sm btn-outline-danger"
                                        title="Eliminar"
                                        @click="deleteSubject(subject)"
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
        <div ref="modalElement"
            class="modal fade"
            id="subjectModal"
            tabindex="-1"
            aria-hidden="true"
        >

            <div class="modal-dialog modal-lg modal-dialog-centered">

                <div class="modal-content">

                    <!-- MODAL HEADER -->
                    <div class="modal-header">

                        <h5 class="modal-title">

                            <i
                                class="bi bi-book me-2"
                            ></i>

                            {{ isEditing
                                ? "Editar Disciplina"
                                : "Nova Disciplina"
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

                        <form @submit.prevent="saveSubject">

                            <!-- NOME -->
                            <div class="mb-3">

                                <label class="form-label">
                                    Nome da disciplina
                                    <span class="text-danger">*</span>
                                </label>

                                <input
                                    v-model="form.name"
                                    type="text"
                                    class="form-control"
                                    placeholder="Ex.: Matemática"
                                    required
                                    @input="generateSlug"
                                >

                            </div>


                            <!-- SLUG -->
                            <div class="mb-3">

                                <label class="form-label">
                                    Slug
                                    <span class="text-danger">*</span>
                                </label>

                                <input
                                    v-model="form.slug"
                                    type="text"
                                    class="form-control"
                                    placeholder="Ex.: matematica"
                                    required
                                >

                                <small class="text-muted">
                                    Identificador utilizado nas URLs e no sistema.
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
                                    placeholder="Descrição da disciplina..."
                                ></textarea>

                            </div>


                            <!-- STATUS -->
                            <div class="form-check form-switch mb-3">

                                <input
                                    v-model="form.status"
                                    class="form-check-input"
                                    type="checkbox"
                                    id="subjectStatus"
                                >

                                <label
                                    class="form-check-label"
                                    for="subjectStatus"
                                >
                                    Disciplina ativa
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

import {ref,computed,onMounted} from "vue";
import api from "../services/api";
import {Modal} from "bootstrap";




// ==========================================
// ESTADOS
// ==========================================

const subjects = ref([]);

const loading = ref(false);

const saving = ref(false);

const error = ref("");

const formError = ref("");

const search = ref("");

const isEditing = ref(false);

const editingId = ref(null);


// ==========================================
// FORMULÁRIO
// ==========================================

const form = ref({

    name: "",

    slug: "",

    description: "",

    status: true

});


// ==========================================
// MODAL
// ==========================================
const modalElement = ref(null);
let subjectModal = null;


// ==========================================
// DISCIPLINAS FILTRADAS
// ==========================================

const filteredSubjects = computed(() => {

    const term = search.value
        .toLowerCase()
        .trim();

    if (!term) {
        return subjects.value;
    }

    return subjects.value.filter(subject => {

        return (
            subject.name
                ?.toLowerCase()
                .includes(term)
            ||
            subject.slug
                ?.toLowerCase()
                .includes(term)
            ||
            subject.description
                ?.toLowerCase()
                .includes(term)
        );

    });

});


// ==========================================
// CARREGAR DISCIPLINAS
// ==========================================

const loadSubjects = async () => {

    loading.value = true;

    error.value = "";

    try {

        const response = await api.get(
            "/subjects"
        );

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

    } finally {

        loading.value = false;

    }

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
    if (!subjectModal) {
        subjectModal = new Modal(modalElement.value);
    }

    subjectModal.show();
};


// ==========================================
// ABRIR MODAL PARA EDITAR
// ==========================================
const openEditModal = (subject) => {
    isEditing.value = true;
    editingId.value = subject.id;

    form.value = {
        name: subject.name || "",
        slug: subject.slug || "",
        description: subject.description || "",
        status: subject.status !== false
    };

    formError.value = "";

    if (!subjectModal) {
        subjectModal = new Modal(
            modalElement.value
        );
    }

    subjectModal.show();
};


// ==========================================
// SALVAR DISCIPLINA
// ==========================================

const saveSubject = async () => {

    saving.value = true;

    formError.value = "";

    try {

        const data = {

            name: form.value.name.trim(),

            slug: form.value.slug.trim(),

            description:
                form.value.description.trim(),

            status: form.value.status

        };


        if (!data.name) {

            throw new Error(
                "Informe o nome da disciplina."
            );

        }


        if (!data.slug) {

            throw new Error(
                "Informe o slug da disciplina."
            );

        }


        if (isEditing.value) {

            await api.put(
                `/subjects/${editingId.value}`,
                data
            );

        } else {

            await api.post(
                "/subjects",
                data
            );

        }


        await loadSubjects();


        if (subjectModal) {
            subjectModal.hide();
        }


        resetForm();

    } catch (err) {

        console.error(
            "Erro ao salvar disciplina:",
            err
        );

        formError.value =
            err.response?.data?.message ||
            err.message ||
            "Erro ao salvar disciplina.";

    } finally {

        saving.value = false;

    }

};


// ==========================================
// ELIMINAR DISCIPLINA
// ==========================================

const deleteSubject = async (subject) => {

    const confirmed = confirm(
        `Tem certeza que deseja eliminar a disciplina "${subject.name}"?`
    );

    if (!confirmed) {
        return;
    }


    error.value = "";


    try {

        await api.delete(
            `/subjects/${subject.id}`
        );

        await loadSubjects();

    } catch (err) {

        console.error(
            "Erro ao eliminar disciplina:",
            err
        );

        error.value =
            err.response?.data?.message ||
            "Erro ao eliminar disciplina.";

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

    return text.substring(
        0,
        length
    ) + "...";

};


// ==========================================
// INICIALIZAÇÃO
// ==========================================

onMounted(() => {
    loadSubjects();
});

</script>
