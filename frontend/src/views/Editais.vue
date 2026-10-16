<script setup>
import { ref, computed, onMounted } from "vue";
import api from "../services/api.js";

// =====================================================
// ESTADO
// =====================================================

const universities = ref([]);
const editais = ref([]);

const selectedUniversityId = ref("");
const title = ref("");
const file = ref(null);

const loading = ref(false);
const uploading = ref(false);
const deleting = ref("");

const error = ref("");
const success = ref("");

// =====================================================
// CARREGAR DADOS
// =====================================================

const loadData = async () => {
    loading.value = true;
    error.value = "";

    try {
        const [universitiesRes, editaisRes] =
            await Promise.all([
                api.get("/universities"),
                api.get("/editais")
            ]);

        universities.value =
            universitiesRes.data.universities || [];

        editais.value =
            editaisRes.data.editais || [];
    } catch (err) {
        console.error("Erro ao carregar editais:", err);

        error.value =
            err.response?.data?.message ||
            "Não foi possível carregar os editais.";
    } finally {
        loading.value = false;
    }
};

const filteredEditais = computed(() => {
    if (!selectedUniversityId.value) {
        return editais.value;
    }

    return editais.value.filter(
        edital =>
            edital.university_id ===
            Number(selectedUniversityId.value)
    );
});

const getUniversityName = (edital) => {
    if (edital.university?.name) {
        return edital.university.name;
    }

    const university = universities.value.find(
        item => item.id === edital.university_id
    );

    return university ? university.name : "—";
};

// =====================================================
// UPLOAD
// =====================================================

const pickFile = (event) => {
    file.value = event.target.files?.[0] || null;
    success.value = "";
    error.value = "";
};

const uploadEdital = async () => {
    error.value = "";
    success.value = "";

    if (!selectedUniversityId.value) {
        error.value = "Selecione a universidade.";
        return;
    }

    if (!file.value) {
        error.value = "Escolha o PDF do edital.";
        return;
    }

    uploading.value = true;

    try {
        const formData = new FormData();
        formData.append("document", file.value);
        formData.append(
            "university_id",
            selectedUniversityId.value
        );

        if (title.value.trim()) {
            formData.append(
                "title",
                title.value.trim()
            );
        }

        const response = await api.post(
            "/editais",
            formData
        );

        success.value =
            response.data.message ||
            "Edital enviado com sucesso.";

        title.value = "";
        file.value = null;

        // limpa o input de ficheiro
        const input =
            document.querySelector(
                "input[type=file]"
            );

        if (input) {
            input.value = "";
        }

        await loadData();
    } catch (err) {
        console.error("Erro no upload:", err);

        error.value =
            err.response?.data?.message ||
            "Não foi possível enviar o edital.";
    } finally {
        uploading.value = false;
    }
};

// =====================================================
// REMOVER
// =====================================================

const removeEdital = async (edital) => {
    const confirmed = window.confirm(
        `Remover o edital "${edital.title}"?`
    );

    if (!confirmed) {
        return;
    }

    error.value = "";
    success.value = "";
    deleting.value = edital.id;

    try {
        const response = await api.delete(
            `/editais/${edital.id}`
        );

        success.value =
            response.data.message ||
            "Edital removido.";

        await loadData();
    } catch (err) {
        console.error("Erro ao remover:", err);

        error.value =
            err.response?.data?.message ||
            "Não foi possível remover o edital.";
    } finally {
        deleting.value = "";
    }
};

// =====================================================
// AUXILIARES
// =====================================================

const fileUrl = (edital) => {
    const base = (api.defaults.baseURL || "")
        .replace(/\/api\/?$/, "");

    // /uploads/editais/* é público (não passa pelo
    // guard de exams), abre direto no navegador.
    return `${base}/uploads/editais/${edital.file_name}`;
};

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

onMounted(loadData);
</script>

<template>
    <div>
        <!-- HEADER -->
        <div class="mb-4">
            <h2 class="fw-bold mb-1">Editais</h2>

            <p class="text-muted mb-0">
                Carregue os PDFs dos editais de admissão.
                Ficam disponíveis no website público,
                dentro do cartão de cada universidade.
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
                    <i class="bi bi-file-earmark-arrow-up me-2"></i>
                    Upload de edital (PDF)
                </h6>
            </div>

            <div class="card-body">
                <div class="row g-3">
                    <!-- UNIVERSIDADE -->
                    <div class="col-md-4">
                        <label class="form-label fw-semibold">
                            Universidade
                        </label>

                        <select
                            v-model="selectedUniversityId"
                            class="form-select"
                            :disabled="loading"
                        >
                            <option value="">
                                {{
                                    loading
                                        ? "A carregar universidades..."
                                        : "Selecione uma universidade"
                                }}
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

                    <!-- TÍTULO -->
                    <div class="col-md-4">
                        <label class="form-label fw-semibold">
                            Título
                            <span class="text-muted fw-normal">
                                (opcional)
                            </span>
                        </label>

                        <input
                            v-model="title"
                            type="text"
                            class="form-control"
                            placeholder="Ex.: Edital de Admissão 2027"
                        />
                    </div>

                    <!-- FICHEIRO -->
                    <div class="col-md-4">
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
                </div>

                <button
                    type="button"
                    class="btn btn-primary mt-3"
                    :disabled="uploading || !file"
                    @click="uploadEdital"
                >
                    <span
                        v-if="uploading"
                        class="spinner-border spinner-border-sm me-2"
                    ></span>
                    <i v-else class="bi bi-upload me-2"></i>
                    Enviar edital
                </button>
            </div>
        </div>

        <!-- LISTA -->
        <div class="card border-0 shadow-sm">
            <div class="card-header bg-white py-3 d-flex justify-content-between align-items-center">
                <h6 class="mb-0 fw-semibold">
                    <i class="bi bi-file-earmark-text me-2"></i>
                    Editais carregados
                </h6>

                <span class="badge text-bg-primary">
                    {{ filteredEditais.length }}
                </span>
            </div>

            <div class="card-body">
                <!-- LOADING -->
                <div
                    v-if="loading"
                    class="text-center py-4"
                >
                    <div
                        class="spinner-border spinner-border-sm text-primary"
                    ></div>
                </div>

                <!-- VAZIO -->
                <div
                    v-else-if="filteredEditais.length === 0"
                    class="text-muted text-center py-4"
                >
                    <i
                        class="bi bi-inbox"
                        style="font-size: 2rem"
                    ></i>
                    <p class="mt-2 mb-0">
                        Nenhum edital carregado.
                    </p>
                </div>

                <!-- TABELA -->
                <div v-else class="table-responsive">
                    <table
                        class="table table-borderless align-middle mb-0"
                    >
                        <thead>
                            <tr class="text-muted small">
                                <th>Edital</th>
                                <th>Universidade</th>
                                <th>Tamanho</th>
                                <th>Enviado</th>
                                <th class="text-end">
                                    Ações
                                </th>
                            </tr>
                        </thead>

                        <tbody>
                            <tr
                                v-for="edital in filteredEditais"
                                :key="edital.id"
                            >
                                <td>
                                    <a
                                        :href="fileUrl(edital)"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        class="fw-semibold text-decoration-none"
                                    >
                                        <i
                                            class="bi bi-file-earmark-pdf me-1 text-danger"
                                        ></i>
                                        {{ edital.title }}
                                    </a>

                                    <div class="text-muted small">
                                        {{ edital.original_name }}
                                    </div>
                                </td>

                                <td>
                                    {{ getUniversityName(edital) }}
                                </td>

                                <td>
                                    {{ formatBytes(edital.file_size) }}
                                </td>

                                <td class="text-muted small">
                                    {{ formatDate(edital.createdAt) }}
                                </td>

                                <td class="text-end">
                                    <a
                                        :href="fileUrl(edital)"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        class="btn btn-sm btn-outline-primary me-2"
                                    >
                                        <i class="bi bi-box-arrow-up-right me-1"></i>
                                        Abrir
                                    </a>

                                    <button
                                        type="button"
                                        class="btn btn-sm btn-outline-danger"
                                        :disabled="deleting === edital.id"
                                        @click="removeEdital(edital)"
                                    >
                                        <span
                                            v-if="deleting === edital.id"
                                            class="spinner-border spinner-border-sm"
                                        ></span>
                                        <i v-else class="bi bi-trash me-1"></i>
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
