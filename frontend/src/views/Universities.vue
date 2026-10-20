<script setup>
import {ref,onMounted,nextTick} from "vue";
import { Modal } from "bootstrap";
import api from "../services/api";

const universities = ref([]);
const loading = ref(false);
const saving = ref(false);
const error = ref("");
const success = ref("");
const isEdit = ref(false);


const modalElement = ref(null);
let universityModal = null;

const form = ref({
    id: null,
    name: "",
    short_name: "",
    slug: "",
    description: "",
    logo: "",
    website: "",
    status: true
});

const loadUniversities = async () => {
    loading.value = true;
    error.value = "";
    try {
        const response = await api.get("/universities");
        universities.value = response.data.universities ||
            response.data || [];
    } catch (err){
        console.error(
            "Erro ao carregar universidades:",
            err
        );
        error.value = err.response?.data?.message ||
            "Erro ao carregar universidades.";
    } finally {
        loading.value = false;
    }
};


// ======================================================
// RESET FORM
// ======================================================

const resetForm = () => {

    form.value = {
        id: null,
        name: "",
        short_name: "",
        slug: "",
        description: "",
        logo: "",
        website: "",
        status: true
    };

    error.value = "";

};

const generateSlug = () => {
    if (isEdit.value) {
        return;
    }
    form.value.slug = form.value.name
            .toLowerCase()
            .normalize("NFD")
            .replace(
                /[\u0300-\u036f]/g,
                ""
            )
            .replace(
                /[^a-z0-9]+/g,
                "-"
            )
            .replace(
                /^-+|-+$/g,
                ""
            );

};


// ======================================================
// CREATE
// ======================================================

const openCreateModal = async () => {
    resetForm();
    isEdit.value = false;
    await nextTick();
    universityModal.show();

};


// ======================================================
// EDIT
// ======================================================

const openEditModal = async (university) => {
    resetForm();
    isEdit.value = true;
    form.value = {
        id:university.id,
        name: university.name || "",
        short_name: university.short_name || "",
        slug: university.slug || "",
        description: university.description || "",
        logo:university.logo || "",
        website: university.website || "",
        status: Boolean(university.status)
    };
    await nextTick();
    universityModal.show();
};


// ======================================================
// SAVE
// ======================================================

const saveUniversity = async () => {
    saving.value = true;
    error.value = "";
    success.value = "";
    try {

        const payload = {
            name: form.value.name.trim(),
            short_name: form.value.short_name ?.trim() || null,
            slug:form.value.slug.trim(),
            description:form.value.description ?.trim() || null,
            logo: form.value.logo ?.trim() || null,
            website: form.value.website ?.trim() || null,
            status:Boolean(form.value.status
                )
        };


        let response;
        if (isEdit.value){
            response = await api.put(`/universities/${form.value.id}`,payload);
        } else {
            response = await api.post("/universities",payload);
        }

        success.value =  response.data.message ||
            (
                isEdit.value
                    ? "Universidade atualizada com sucesso."
                    : "Universidade cadastrada com sucesso."
            );


        universityModal.hide();

        resetForm();

        await loadUniversities();


    } catch (err) {

        console.error(
            "Erro ao salvar universidade:",
            err
        );


        error.value =
            err.response?.data?.message ||
            "Erro ao salvar universidade.";

    } finally {

        saving.value = false;

    }

};


// ======================================================
// DELETE
// ======================================================

const deleteUniversity = async (university) =>{
    const confirmation = window.confirm(
            `Deseja realmente apagar a universidade "${university.name}"?`
        );


    if (!confirmation) {
        return;
    }


    error.value = "";
    success.value = "";


    try {

        const response =
            await api.delete(
                `/universities/${university.id}`
            );


        success.value =
            response.data.message ||
            "Universidade apagada com sucesso.";


        await loadUniversities();


    } catch (err) {

        console.error(
            "Erro ao apagar universidade:",
            err
        );


        error.value =
            err.response?.data?.message ||
            "Erro ao apagar universidade.";

    }

};


// ======================================================
// WEBSITE LABEL
// ======================================================

const formatWebsite = (website) => {
    if (!website) {
        return "—";
    }
    return website.replace(
        /^https?:\/\//,
        ""
    );
};


// ======================================================
// MOUNT
// ======================================================

onMounted(async () => {
        universityModal = new Modal(modalElement.value);
        await loadUniversities();
    }
);

</script>

<template>
    <div>
        <!-- ================================================== -->
        <!-- HEADER -->
        <!-- ================================================== -->
        <div class="d-flex justify-content-between align-items-center mb-4">
            <div>
                <h2 class="fw-bold mb-1">Universidades</h2>

                <p class="text-muted mb-0">
                    Gestão das universidades disponíveis na plataforma
                </p>
            </div>

            <button
                type="button"
                class="btn btn-primary"
                @click="openCreateModal"
            >
                <i class="bi bi-building-add me-2"></i>
                Nova Universidade
            </button>
        </div>

        <!-- ================================================== -->
        <!-- SUCCESS -->
        <!-- ================================================== -->
        <div
            v-if="success"
            class="alert alert-success alert-dismissible fade show"
        >
            <i class="bi bi-check-circle me-2"></i>

            {{ success }}

            <button
                type="button"
                class="btn-close"
                @click="success = ''"
            ></button>
        </div>

        <!-- ================================================== -->
        <!-- ERROR -->
        <!-- ================================================== -->
        <div
            v-if="error && !universityModal?._isShown"
            class="alert alert-danger"
        >
            <i class="bi bi-exclamation-triangle me-2"></i>
            {{ error }}
        </div>

        <!-- ================================================== -->
        <!-- CARD -->
        <!-- ================================================== -->
        <div class="card border-0 shadow-sm">
            <div class="card-header bg-white py-3">
                <div class="d-flex justify-content-between align-items-center">
                    <h6 class="mb-0 fw-semibold">
                        <i class="bi bi-buildings me-2"></i>
                        Lista de Universidades
                    </h6>

                    <span class="badge text-bg-light border">
                        {{ universities.length }} universidade(s)
                    </span>
                </div>
            </div>

            <div class="card-body p-0">
                <!-- LOADING -->
                <div
                    v-if="loading"
                    class="text-center py-5"
                >
                    <div class="spinner-border text-primary"></div>

                    <div class="text-muted mt-2">
                        Carregando universidades...
                    </div>
                </div>

                <!-- TABLE -->
                <div
                    v-else
                    class="table-responsive"
                >
                    <table class="table table-hover align-middle mb-0">
                        <thead class="table-light">
                            <tr>
                                <th class="ps-4">#</th>
                                <th>Universidade</th>
                                <th>Sigla</th>
                                <th>Slug</th>
                                <th>Website</th>
                                <th>Estado</th>
                                <th class="text-center">Ações</th>
                            </tr>
                        </thead>

                        <tbody>
                            <tr
                                v-for="university in universities"
                                :key="university.id"
                            >
                                <!-- ID -->
                                <td class="ps-4 text-muted">
                                    {{ university.id }}
                                </td>

                                <!-- UNIVERSITY -->
                                <td>
                                    <div class="d-flex align-items-center">
                                        <div class="university-icon me-3">
                                            <i class="bi bi-building"></i>
                                        </div>

                                        <div>
                                            <div class="fw-semibold">
                                                {{ university.name }}
                                            </div>

                                            <small
                                                v-if="university.description"
                                                class="text-muted description-preview"
                                            >
                                                {{ university.description }}
                                            </small>
                                        </div>
                                    </div>
                                </td>

                                <!-- SHORT NAME -->
                                <td>
                                    <span
                                        v-if="university.short_name"
                                        class="badge text-bg-primary"
                                    >
                                        {{ university.short_name }}
                                    </span>

                                    <span
                                        v-else
                                        class="text-muted"
                                    >
                                        —
                                    </span>
                                </td>

                                <!-- SLUG -->
                                <td>
                                    <code>{{ university.slug }}</code>
                                </td>

                                <!-- WEBSITE -->
                                <td>
                                    <a
                                        v-if="university.website"
                                        :href="university.website"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        class="text-decoration-none"
                                    >
                                        {{ formatWebsite(university.website) }}

                                        <i
                                            class="bi bi-box-arrow-up-right ms-1 small"
                                        ></i>
                                    </a>

                                    <span
                                        v-else
                                        class="text-muted"
                                    >
                                        —
                                    </span>
                                </td>

                                <!-- STATUS -->
                                <td>
                                    <span
                                        v-if="university.status"
                                        class="badge text-bg-success"
                                    >
                                        <i class="bi bi-check-circle me-1"></i>
                                        Ativa
                                    </span>

                                    <span
                                        v-else
                                        class="badge text-bg-secondary"
                                    >
                                        <i class="bi bi-dash-circle me-1"></i>
                                        Inativa
                                    </span>
                                </td>

                                <!-- ACTIONS -->
                                <td class="text-center">
                                    <button
                                        type="button"
                                        class="btn btn-sm btn-outline-primary me-2"
                                        title="Editar"
                                        @click="openEditModal(university)"
                                    >
                                        <i class="bi bi-pencil-square"></i>
                                    </button>

                                    <button
                                        type="button"
                                        class="btn btn-sm btn-outline-danger"
                                        title="Apagar"
                                        @click="deleteUniversity(university)"
                                    >
                                        <i class="bi bi-trash"></i>
                                    </button>
                                </td>
                            </tr>

                            <!-- EMPTY -->
                            <tr v-if="universities.length === 0">
                                <td
                                    colspan="7"
                                    class="text-center text-muted py-5"
                                >
                                    <i
                                        class="bi bi-buildings fs-1 d-block mb-3"
                                    ></i>

                                    <div class="fw-semibold">
                                        Nenhuma universidade cadastrada
                                    </div>

                                    <small>
                                        Clique em "Nova Universidade" para começar.
                                    </small>
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </div>

        <!-- ================================================== -->
        <!-- MODAL -->
        <!-- ================================================== -->
        <div
            ref="modalElement"
            class="modal fade"
            tabindex="-1"
            aria-hidden="true"
        >
            <div class="modal-dialog modal-lg modal-dialog-centered">
                <div class="modal-content border-0 shadow">
                    <!-- HEADER -->
                    <div class="modal-header">
                        <h5 class="modal-title">
                            <i
                                :class="
                                    isEdit
                                        ? 'bi bi-pencil-square'
                                        : 'bi bi-building-add'
                                "
                                class="me-2"
                            ></i>

                            {{
                                isEdit
                                    ? "Editar Universidade"
                                    : "Nova Universidade"
                            }}
                        </h5>

                        <button
                            type="button"
                            class="btn-close"
                            data-bs-dismiss="modal"
                            :disabled="saving"
                        ></button>
                    </div>

                    <!-- FORM -->
                    <form @submit.prevent="saveUniversity">
                        <div class="modal-body p-4">
                            <!-- ERROR -->
                            <div
                                v-if="error"
                                class="alert alert-danger"
                            >
                                <i class="bi bi-exclamation-triangle me-2"></i>
                                {{ error }}
                            </div>

                            <div class="row g-3">
                                <!-- ================================================== -->
                                <!-- NAME -->
                                <!-- ================================================== -->
                                <div class="col-md-8">
                                    <label class="form-label fw-semibold">
                                        Nome da Universidade
                                        <span class="text-danger">*</span>
                                    </label>

                                    <input
                                        v-model="form.name"
                                        type="text"
                                        class="form-control"
                                        placeholder="Ex.: Universidade Eduardo Mondlane"
                                        required
                                        @input="generateSlug"
                                    />
                                </div>

                                <!-- ================================================== -->
                                <!-- SHORT NAME -->
                                <!-- ================================================== -->
                                <div class="col-md-4">
                                    <label class="form-label fw-semibold">
                                        Sigla
                                    </label>

                                    <input
                                        v-model="form.short_name"
                                        type="text"
                                        class="form-control"
                                        placeholder="Ex.: UEM"
                                    />
                                </div>

                                <!-- ================================================== -->
                                <!-- SLUG -->
                                <!-- ================================================== -->
                                <div class="col-md-8">
                                    <label class="form-label fw-semibold">
                                        Slug
                                        <span class="text-danger">*</span>
                                    </label>

                                    <div class="input-group">
                                        <span class="input-group-text">
                                            <i class="bi bi-link-45deg"></i>
                                        </span>

                                        <input
                                            v-model="form.slug"
                                            type="text"
                                            class="form-control"
                                            placeholder="universidade-eduardo-mondlane"
                                            required
                                        />
                                    </div>

                                    <small class="text-muted">
                                        Identificador usado nas URLs da plataforma.
                                    </small>
                                </div>

                                <!-- ================================================== -->
                                <!-- STATUS -->
                                <!-- ================================================== -->
                                <div class="col-md-4">
                                    <label
                                        class="form-label fw-semibold d-block"
                                    >
                                        Estado
                                    </label>

                                    <div class="form-check form-switch mt-2">
                                        <input
                                            id="universityStatus"
                                            v-model="form.status"
                                            class="form-check-input"
                                            type="checkbox"
                                        />

                                        <label
                                            class="form-check-label"
                                            for="universityStatus"
                                        >
                                            {{
                                                form.status
                                                    ? "Ativa"
                                                    : "Inativa"
                                            }}
                                        </label>
                                    </div>
                                </div>

                                <!-- ================================================== -->
                                <!-- WEBSITE -->
                                <!-- ================================================== -->
                                <div class="col-md-6">
                                    <label class="form-label fw-semibold">
                                        Website
                                    </label>

                                    <input
                                        v-model="form.website"
                                        type="url"
                                        class="form-control"
                                        placeholder="https://www.uem.mz"
                                    />
                                </div>

                                <!-- ================================================== -->
                                <!-- LOGO -->
                                <!-- ================================================== -->
                                <div class="col-md-6">
                                    <label class="form-label fw-semibold">
                                        Logo
                                    </label>

                                    <input
                                        v-model="form.logo"
                                        type="text"
                                        class="form-control"
                                        placeholder="URL ou caminho do logotipo"
                                    />
                                </div>

                                <!-- ================================================== -->
                                <!-- DESCRIPTION -->
                                <!-- ================================================== -->
                                <div class="col-12">
                                    <label class="form-label fw-semibold">
                                        Descrição
                                    </label>

                                    <textarea
                                        v-model="form.description"
                                        class="form-control"
                                        rows="4"
                                        placeholder="Breve descrição da universidade..."
                                    ></textarea>
                                </div>
                            </div>
                        </div>

                        <!-- ================================================== -->
                        <!-- FOOTER -->
                        <!-- ================================================== -->
                        <div class="modal-footer bg-light">
                            <button
                                type="button"
                                class="btn btn-outline-secondary"
                                data-bs-dismiss="modal"
                                :disabled="saving"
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
                                    :class="
                                        isEdit
                                            ? 'bi bi-check-lg'
                                            : 'bi bi-plus-lg'
                                    "
                                    class="me-2"
                                ></i>

                                {{
                                    saving
                                        ? "Salvando..."
                                        : isEdit
                                            ? "Salvar Alterações"
                                            : "Cadastrar Universidade"
                                }}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    </div>
</template>

<style scoped>

.university-icon {
    width: 42px;
    height: 42px;

    display: flex;
    align-items: center;
    justify-content: center;

    border-radius: 10px;

    background:
        var(
            --bs-primary-bg-subtle
        );

    color:
        var(
            --bs-primary
        );

    font-size: 1.2rem;
}


.description-preview {
    display: block;

    max-width: 300px;

    white-space: nowrap;

    overflow: hidden;

    text-overflow: ellipsis;
}


.table > :not(caption) > * > * {
    padding-top: 0.9rem;
    padding-bottom: 0.9rem;
}

</style>