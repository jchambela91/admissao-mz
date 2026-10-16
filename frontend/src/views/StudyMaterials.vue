<script setup>
import { ref, computed, onMounted, watch } from "vue";
import api from "../services/api.js";

// =====================================================
// ESTADO
// =====================================================

const subjects = ref([]);
const topics = ref([]);

const materials = ref([]);

const loading = ref(false);
const saving = ref(false);
const deleting = ref("");

const error = ref("");
const success = ref("");

// formulário
const subjectId = ref("");
const topicId = ref("");
const title = ref("");
const description = ref("");
const type = ref("pdf");
const externalUrl = ref("");
const file = ref(null);
const status = ref("active");

// =====================================================
// CARREGAR DADOS
// =====================================================

const loadSubjects = async () => {
    try {
        const response = await api.get("/subjects");
        subjects.value = response.data.subjects || [];
    } catch (err) {
        console.error("Erro ao carregar disciplinas:", err);
    }
};

const loadTopics = async () => {
    if (!subjectId.value) {
        topics.value = [];
        topicId.value = "";
        return;
    }

    try {
        const response = await api.get(
            `/topics/subject/${subjectId.value}`
        );
        topics.value = response.data.topics || [];
        topicId.value = "";
    } catch (err) {
        console.error("Erro ao carregar tópicos:", err);
        topics.value = [];
    }
};

watch(subjectId, loadTopics);

const loadMaterials = async () => {
    loading.value = true;
    error.value = "";

    try {
        const response = await api.get("/study-material");
        materials.value = response.data.materials || [];
    } catch (err) {
        console.error("Erro ao carregar materiais:", err);

        error.value =
            err.response?.data?.message ||
            "Não foi possível carregar os materiais.";
    } finally {
        loading.value = false;
    }
};

const filteredMaterials = computed(() => {
    if (!subjectId.value) {
        return materials.value;
    }

    return materials.value.filter(
        (m) => m.subject_id === Number(subjectId.value)
    );
});

const getSubjectName = (material) => {
    if (material.subject?.name) {
        return material.subject.name;
    }

    const subject = subjects.value.find(
        (s) => s.id === material.subject_id
    );

    return subject ? subject.name : "—";
};

const getTopicName = (material) => {
    if (material.topic?.name) {
        return material.topic.name;
    }

    if (!material.topic_id) {
        return "—";
    }

    const topic = topics.value.find(
        (t) => t.id === material.topic_id
    );

    return topic ? topic.name : "—";
};

// =====================================================
// UPLOAD / CRIAÇÃO
// =====================================================

const pickFile = (event) => {
    file.value = event.target.files?.[0] || null;
    error.value = "";
    success.value = "";
};

const resetForm = () => {
    topicId.value = "";
    title.value = "";
    description.value = "";
    type.value = "pdf";
    externalUrl.value = "";
    file.value = null;
    status.value = "active";

    const input = document.querySelector("input[type=file]");
    if (input) {
        input.value = "";
    }
};

const saveMaterial = async () => {
    error.value = "";
    success.value = "";

    if (!subjectId.value) {
        error.value = "Selecione a disciplina.";
        return;
    }

    if (!title.value.trim()) {
        error.value = "Informe o título do material.";
        return;
    }

    if (type.value === "pdf" && !file.value) {
        error.value = "Escolha o PDF do material.";
        return;
    }

    if (type.value === "link" && !externalUrl.value.trim()) {
        error.value = "Informe o URL do link.";
        return;
    }

    saving.value = true;

    try {
        const formData = new FormData();
        formData.append("title", title.value.trim());
        formData.append("subject_id", subjectId.value);

        if (topicId.value) {
            formData.append("topic_id", topicId.value);
        }

        if (description.value.trim()) {
            formData.append("description", description.value.trim());
        }

        formData.append("status", status.value);

        if (type.value === "pdf") {
            formData.append("file", file.value);
        } else {
            formData.append("external_url", externalUrl.value.trim());
        }

        const response = await api.post("/study-material", formData);

        success.value =
            response.data.message || "Material criado com sucesso.";

        resetForm();
        await loadMaterials();
    } catch (err) {
        console.error("Erro ao guardar material:", err);

        error.value =
            err.response?.data?.message ||
            "Não foi possível guardar o material.";
    } finally {
        saving.value = false;
    }
};

// =====================================================
// REMOVER
// =====================================================

const removeMaterial = async (material) => {
    const confirmed = window.confirm(
        `Remover o material "${material.title}"?`
    );

    if (!confirmed) {
        return;
    }

    error.value = "";
    success.value = "";
    deleting.value = material.id;

    try {
        const response = await api.delete(
            `/study-material/${material.id}`
        );

        success.value =
            response.data.message || "Material removido.";

        await loadMaterials();
    } catch (err) {
        console.error("Erro ao remover:", err);

        error.value =
            err.response?.data?.message ||
            "Não foi possível remover o material.";
    } finally {
        deleting.value = "";
    }
};

// =====================================================
// AUXILIARES
// =====================================================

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

onMounted(async () => {
    await loadSubjects();
    await loadMaterials();
});
</script>

<template>
    <div>
        <!-- HEADER -->
        <div class="mb-4">
            <h2 class="fw-bold mb-1">Materiais de estudo</h2>

            <p class="text-muted mb-0">
                Carregue PDFs ou adicione links de estudo por
                disciplina. Ficam disponíveis no painel do
                aluno, dentro de cada disciplina.
            </p>
        </div>

        <!-- ALERTS -->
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

        <div v-if="error" class="alert alert-danger">
            <i class="bi bi-exclamation-triangle me-2"></i>
            {{ error }}
            <button
                type="button"
                class="btn-close"
                @click="error = ''"
            ></button>
        </div>

        <!-- UPLOAD -->
        <div class="card border-0 shadow-sm mb-4">
            <div class="card-header bg-white py-3">
                <h6 class="mb-0 fw-semibold">
                    <i class="bi bi-journal-arrow-up me-2"></i>
                    Adicionar material
                </h6>
            </div>

            <div class="card-body">
                <div class="row g-3">
                    <!-- DISCIPLINA -->
                    <div class="col-md-3">
                        <label class="form-label fw-semibold">
                            Disciplina
                        </label>

                        <select
                            v-model="subjectId"
                            class="form-select"
                            :disabled="loading"
                        >
                            <option value="">
                                {{ loading ? "A carregar..." : "Selecione" }}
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

                    <!-- TÓPICO -->
                    <div class="col-md-3">
                        <label class="form-label fw-semibold">
                            Tópico
                            <span class="text-muted fw-normal">
                                (opcional)
                            </span>
                        </label>

                        <select
                            v-model="topicId"
                            class="form-select"
                            :disabled="!subjectId"
                        >
                            <option value="">
                                {{
                                    subjectId
                                        ? "Sem tópico"
                                        : "Escolha a disciplina"
                                }}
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

                    <!-- TÍTULO -->
                    <div class="col-md-3">
                        <label class="form-label fw-semibold">
                            Título
                        </label>

                        <input
                            v-model="title"
                            type="text"
                            class="form-control"
                            placeholder="Ex.: Introdução à Cinemática"
                        />
                    </div>

                    <!-- TIPO -->
                    <div class="col-md-3">
                        <label class="form-label fw-semibold">
                            Tipo
                        </label>

                        <select v-model="type" class="form-select">
                            <option value="pdf">PDF (ficheiro)</option>
                            <option value="link">Link externo</option>
                        </select>
                    </div>
                </div>

                <div class="row g-3 mt-1">
                    <!-- DESCRIÇÃO -->
                    <div class="col-md-6">
                        <label class="form-label fw-semibold">
                            Descrição
                            <span class="text-muted fw-normal">
                                (opcional)
                            </span>
                        </label>

                        <input
                            v-model="description"
                            type="text"
                            class="form-control"
                            placeholder="Breve descrição do material"
                        />
                    </div>

                    <!-- FICHEIRO (PDF) -->
                    <div
                        v-if="type === 'pdf'"
                        class="col-md-3"
                    >
                        <label class="form-label fw-semibold">
                            Ficheiro PDF
                        </label>

                        <input
                            type="file"
                            class="form-control"
                            accept="application/pdf"
                            @change="pickFile"
                        />
                    </div>

                    <!-- URL (LINK) -->
                    <div v-else class="col-md-3">
                        <label class="form-label fw-semibold">
                            URL do link
                        </label>

                        <input
                            v-model="externalUrl"
                            type="url"
                            class="form-control"
                            placeholder="https://..."
                        />
                    </div>

                    <!-- ESTADO -->
                    <div class="col-md-3">
                        <label class="form-label fw-semibold">
                            Estado
                        </label>

                        <select v-model="status" class="form-select">
                            <option value="active">Visível ao aluno</option>
                            <option value="inactive">Oculto</option>
                        </select>
                    </div>
                </div>

                <button
                    type="button"
                    class="btn btn-primary mt-3"
                    :disabled="saving"
                    @click="saveMaterial"
                >
                    <span
                        v-if="saving"
                        class="spinner-border spinner-border-sm me-2"
                    ></span>
                    <i v-else class="bi bi-plus-circle me-2"></i>
                    Guardar material
                </button>
            </div>
        </div>

        <!-- LISTA -->
        <div class="card border-0 shadow-sm">
            <div
                class="card-header bg-white py-3 d-flex justify-content-between align-items-center"
            >
                <h6 class="mb-0 fw-semibold">
                    <i class="bi bi-journal-text me-2"></i>
                    Materiais registados
                </h6>

                <span class="badge text-bg-primary">
                    {{ filteredMaterials.length }}
                </span>
            </div>

            <div class="card-body">
                <div v-if="loading" class="text-center py-4">
                    <div
                        class="spinner-border spinner-border-sm text-primary"
                    ></div>
                </div>

                <div
                    v-else-if="filteredMaterials.length === 0"
                    class="text-muted text-center py-4"
                >
                    <i
                        class="bi bi-inbox"
                        style="font-size: 2rem"
                    ></i>
                    <p class="mt-2 mb-0">
                        Nenhum material registado.
                    </p>
                </div>

                <div v-else class="table-responsive">
                    <table
                        class="table table-borderless align-middle mb-0"
                    >
                        <thead>
                            <tr class="text-muted small">
                                <th>Título</th>
                                <th>Disciplina</th>
                                <th>Tópico</th>
                                <th>Tipo</th>
                                <th>Estado</th>
                                <th>Criado</th>
                                <th class="text-end">Ações</th>
                            </tr>
                        </thead>

                        <tbody>
                            <tr
                                v-for="material in filteredMaterials"
                                :key="material.id"
                            >
                                <td>
                                    <div class="fw-semibold">
                                        {{ material.title }}
                                    </div>

                                    <div
                                        v-if="material.description"
                                        class="text-muted small"
                                    >
                                        {{ material.description }}
                                    </div>
                                </td>

                                <td>{{ getSubjectName(material) }}</td>

                                <td class="text-muted small">
                                    {{ getTopicName(material) }}
                                </td>

                                <td>
                                    <span
                                        class="badge"
                                        :class="
                                            material.type === 'pdf'
                                                ? 'text-bg-danger'
                                                : 'text-bg-info'
                                        "
                                    >
                                        {{
                                            material.type === "pdf"
                                                ? "PDF"
                                                : "Link"
                                        }}
                                    </span>

                                    <div
                                        v-if="material.type === 'pdf'"
                                        class="text-muted small mt-1"
                                    >
                                        {{ formatBytes(material.file_size) }}
                                    </div>
                                </td>

                                <td>
                                    <span
                                        class="badge"
                                        :class="
                                            material.status === 'active'
                                                ? 'text-bg-success'
                                                : 'text-bg-secondary'
                                        "
                                    >
                                        {{
                                            material.status === "active"
                                                ? "Visível"
                                                : "Oculto"
                                        }}
                                    </span>
                                </td>

                                <td class="text-muted small">
                                    {{ formatDate(material.createdAt) }}
                                </td>

                                <td class="text-end">
                                    <button
                                        type="button"
                                        class="btn btn-sm btn-outline-danger"
                                        :disabled="deleting === material.id"
                                        @click="removeMaterial(material)"
                                    >
                                        <span
                                            v-if="deleting === material.id"
                                            class="spinner-border spinner-border-sm"
                                        ></span>
                                        <i
                                            v-else
                                            class="bi bi-trash me-1"
                                        ></i>
                                        Remover
                                    </button>
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    </div>
</template>
