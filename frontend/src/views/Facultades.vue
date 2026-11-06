<script setup>
import { ref, onMounted, nextTick } from "vue";
import { Modal } from "bootstrap";
import api from "../services/api";

const faculties = ref([]);
const universities = ref([]);

const loading = ref(false);
const saving = ref(false);
const error = ref("");
const success = ref("");
const isEdit = ref(false);

const filterUniversity = ref("");

const modalElement = ref(null);
let facultyModal = null;

const form = ref({
    id: null,
    name: "",
    university_id: "",
    description: "",
    location: "",
    status: true
});


const loadUniversities = async () => {
    try {
        const response = await api.get("/universities");
        universities.value =
            response.data.universities ||
            response.data ||
            [];
    } catch (err) {
        console.error("Erro ao carregar universidades:", err);
    }
};


const loadFaculties = async () => {
    loading.value = true;
    error.value = "";

    try {
        const response = await api.get("/faculties");
        faculties.value =
            response.data.faculties ||
            response.data ||
            [];
    } catch (err) {
        console.error("Erro ao carregar faculdades:", err);
        error.value =
            err.response?.data?.message ||
            "Erro ao carregar faculdades.";
    } finally {
        loading.value = false;
    }
};


const filteredFaculties = () => {
    if (!filterUniversity.value) {
        return faculties.value;
    }

    return faculties.value.filter(
        (faculty) =>
            String(faculty.university_id) ===
            String(filterUniversity.value)
    );
};


const resetForm = () => {
    form.value = {
        id: null,
        name: "",
        university_id: filterUniversity.value || "",
        description: "",
        location: "",
        status: true
    };

    error.value = "";
};


const openCreateModal = () => {
    isEdit.value = false;
    resetForm();

    nextTick(() => {
        if (!facultyModal && modalElement.value) {
            facultyModal = new Modal(modalElement.value);
        }
        facultyModal?.show();
    });
};


const openEditModal = (faculty) => {
    isEdit.value = true;

    form.value = {
        id: faculty.id,
        name: faculty.name,
        university_id: faculty.university_id,
        description: faculty.description || "",
        location: faculty.location || "",
        status: Boolean(faculty.status)
    };

    error.value = "";

    nextTick(() => {
        if (!facultyModal && modalElement.value) {
            facultyModal = new Modal(modalElement.value);
        }
        facultyModal?.show();
    });
};


const saveFaculty = async () => {
    error.value = "";

    if (!form.value.name.trim()) {
        error.value = "Indique o nome da faculdade.";
        return;
    }

    if (!form.value.university_id) {
        error.value = "Seleccione a universidade.";
        return;
    }

    saving.value = true;

    try {
        const payload = {
            name: form.value.name.trim(),
            university_id: Number(form.value.university_id),
            description: form.value.description,
            location: form.value.location.trim() || null,
            status: form.value.status
        };

        const response = isEdit.value
            ? await api.put(`/faculties/${form.value.id}`, payload)
            : await api.post("/faculties", payload);

        success.value =
            response.data.message ||
            (isEdit.value
                ? "Faculdade actualizada com sucesso."
                : "Faculdade criada com sucesso.");

        facultyModal?.hide();
        await loadFaculties();

    } catch (err) {
        error.value =
            err.response?.data?.message ||
            "Erro ao guardar a faculdade.";
    } finally {
        saving.value = false;
    }
};


const deleteFaculty = async (faculty) => {
    const confirmed = window.confirm(
        `Deseja realmente apagar a faculdade "${faculty.name}"?`
    );

    if (!confirmed) return;

    error.value = "";
    success.value = "";

    try {
        const response = await api.delete(`/faculties/${faculty.id}`);
        success.value =
            response.data.message || "Faculdade removida.";
        await loadFaculties();
    } catch (err) {
        error.value =
            err.response?.data?.message ||
            "Erro ao remover a faculdade.";
    }
};


const universityName = (faculty) =>
    faculty.university?.name ||
    universities.value.find(
        (u) => String(u.id) === String(faculty.university_id)
    )?.name ||
    "—";


onMounted(async () => {
    await Promise.all([loadUniversities(), loadFaculties()]);
});
</script>

<template>
    <div>
        <!-- HEADER -->
        <div class="d-flex justify-content-between align-items-center mb-4">
            <div>
                <h2 class="fw-bold mb-1">Faculdades</h2>

                <p class="text-muted mb-0">
                    Faculdades de cada universidade
                </p>
            </div>

            <button class="btn btn-primary" @click="openCreateModal">
                <i class="bi bi-plus-lg me-1"></i>
                Nova faculdade
            </button>
        </div>

        <!-- ALERTS -->
        <div v-if="error" class="alert alert-danger alert-dismissible fade show">
            {{ error }}

            <button
                type="button"
                class="btn-close"
                @click="error = ''"
            ></button>
        </div>

        <div
            v-if="success"
            class="alert alert-success alert-dismissible fade show"
        >
            {{ success }}

            <button
                type="button"
                class="btn-close"
                @click="success = ''"
            ></button>
        </div>

        <!-- FILTER -->
        <div class="card border-0 shadow-sm mb-4">
            <div class="card-body">
                <label class="form-label small text-muted">
                    Filtrar por universidade
                </label>

                <select v-model="filterUniversity" class="form-select">
                    <option value="">Todas as universidades</option>

                    <option
                        v-for="university in universities"
                        :key="university.id"
                        :value="university.id"
                    >
                        {{ university.name }}
                    </option>
                </select>
            </div>
        </div>

        <!-- LOADING -->
        <div v-if="loading" class="text-center py-5">
            <div class="spinner-border"></div>
        </div>

        <!-- TABLE -->
        <div v-else class="card border-0 shadow-sm">
            <div class="table-responsive">
                <table class="table align-middle mb-0">
                    <thead class="table-light">
                        <tr>
                            <th class="ps-4">#</th>
                            <th>Faculdade</th>
                            <th>Universidade</th>
                            <th>Slug</th>
                            <th>Cursos</th>
                            <th>Estado</th>
                            <th class="text-center">Acções</th>
                        </tr>
                    </thead>

                    <tbody>
                        <tr
                            v-for="faculty in filteredFaculties()"
                            :key="faculty.id"
                        >
                            <td class="ps-4">{{ faculty.id }}</td>

                            <td>
                                <span class="fw-semibold">
                                    {{ faculty.name }}
                                </span>

                                <div
                                    v-if="faculty.description"
                                    class="text-muted small"
                                >
                                    {{ faculty.description }}
                                </div>
                            </td>

                            <td>
                                {{ universityName(faculty) }}

                                <div
                                    v-if="faculty.location"
                                    class="text-muted small"
                                >
                                    <i class="bi bi-geo-alt me-1"></i>
                                    {{ faculty.location }}
                                </div>
                            </td>

                            <td>
                                <code>{{ faculty.slug }}</code>
                            </td>

                            <td>
                                <span class="badge text-bg-primary">
                                    {{ faculty.courses?.length || 0 }}
                                </span>
                            </td>

                            <td>
                                <span
                                    v-if="faculty.status"
                                    class="badge text-bg-success"
                                >
                                    <i class="bi bi-check-circle me-1"></i>
                                    Activa
                                </span>

                                <span v-else class="badge text-bg-secondary">
                                    <i class="bi bi-dash-circle me-1"></i>
                                    Inactiva
                                </span>
                            </td>

                            <td class="text-center">
                                <button
                                    type="button"
                                    class="btn btn-sm btn-outline-primary me-2"
                                    title="Editar"
                                    @click="openEditModal(faculty)"
                                >
                                    <i class="bi bi-pencil-square"></i>
                                </button>

                                <button
                                    type="button"
                                    class="btn btn-sm btn-outline-danger"
                                    title="Apagar"
                                    @click="deleteFaculty(faculty)"
                                >
                                    <i class="bi bi-trash"></i>
                                </button>
                            </td>
                        </tr>

                        <tr v-if="filteredFaculties().length === 0">
                            <td colspan="7" class="text-center text-muted py-5">
                                Ainda não existem faculdades registadas.
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </div>

        <!-- MODAL -->
        <div
            ref="modalElement"
            class="modal fade"
            tabindex="-1"
            aria-hidden="true"
        >
            <div class="modal-dialog modal-dialog-centered">
                <div class="modal-content">
                    <form @submit.prevent="saveFaculty">
                        <div class="modal-header">
                            <h5 class="modal-title fw-bold">
                                {{ isEdit ? "Editar faculdade" : "Nova faculdade" }}
                            </h5>

                            <button
                                type="button"
                                class="btn-close"
                                data-bs-dismiss="modal"
                                aria-label="Fechar"
                            ></button>
                        </div>

                        <div class="modal-body">
                            <div v-if="error" class="alert alert-danger">
                                {{ error }}
                            </div>

                            <!-- UNIVERSIDADE -->
                            <div class="mb-3">
                                <label class="form-label">Universidade</label>

                                <select
                                    v-model="form.university_id"
                                    class="form-select"
                                    required
                                >
                                    <option value="" disabled>
                                        Seleccione...
                                    </option>

                                    <option
                                        v-for="university in universities"
                                        :key="university.id"
                                        :value="university.id"
                                    >
                                        {{ university.name }}
                                    </option>
                                </select>
                            </div>

                            <!-- NOME -->
                            <div class="mb-3">
                                <label class="form-label">
                                    Nome da faculdade
                                </label>

                                <input
                                    v-model="form.name"
                                    type="text"
                                    class="form-control"
                                    placeholder="Ex: Faculdade de Medicina"
                                    required
                                />
                            </div>

                            <!-- LOCALIZAÇÃO -->
                            <div class="mb-3">
                                <label class="form-label">
                                    Localização
                                </label>

                                <input
                                    v-model="form.location"
                                    type="text"
                                    class="form-control"
                                    placeholder="Ex: Maputo, Chibuto, Inhambane"
                                />
                            </div>

                            <!-- DESCRIÇÃO -->
                            <div class="mb-3">
                                <label class="form-label">
                                    Descrição
                                </label>

                                <textarea
                                    v-model="form.description"
                                    class="form-control"
                                    rows="3"
                                    placeholder="Opcional"
                                ></textarea>
                            </div>

                            <!-- ESTADO -->
                            <div class="form-check form-switch">
                                <input
                                    v-model="form.status"
                                    class="form-check-input"
                                    type="checkbox"
                                    id="facultyStatus"
                                />

                                <label
                                    class="form-check-label"
                                    for="facultyStatus"
                                >
                                    Activa
                                </label>
                            </div>
                        </div>

                        <div class="modal-footer">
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

                                {{ isEdit ? "Guardar" : "Criar" }}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    </div>
</template>
