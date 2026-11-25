<script setup>
import { ref, computed } from "vue";
import api from "../services/api.js";

// =====================================================
// ESTADO
// =====================================================

const file = ref(null);
const inputKey = ref(0);
const autoPublish = ref(false);

const downloading = ref(false);
const importing = ref(false);

const report = ref(null);
const error = ref("");
const success = ref("");

// =====================================================
// MODELO
// =====================================================

const downloadTemplate = async () => {
    error.value = "";
    downloading.value = true;

    try {
        const response = await api.get(
            "/exams/import-excel/template",
            { responseType: "blob" }
        );

        const url = URL.createObjectURL(
            new Blob([response.data], {
                type:
                    "application/vnd.openxmlformats-officedocument." +
                    "spreadsheetml.sheet"
            })
        );

        const link = document.createElement("a");
        link.href = url;
        link.download = "modelo-exames.xlsx";
        document.body.appendChild(link);
        link.click();
        link.remove();

        URL.revokeObjectURL(url);
    } catch (err) {
        console.error("Erro ao descarregar o modelo:", err);
        error.value =
            err.response?.data?.message ||
            "Não foi possível descarregar o modelo Excel.";
    } finally {
        downloading.value = false;
    }
};

// =====================================================
// FICHEIRO
// =====================================================

const onPickFile = (event) => {
    file.value = event.target.files?.[0] || null;
    error.value = "";
    success.value = "";
    report.value = null;
};

const clearFile = () => {
    file.value = null;
    inputKey.value += 1;
};

// =====================================================
// IMPORTAÇÃO
// =====================================================

const importExcel = async () => {
    error.value = "";
    success.value = "";

    if (!file.value) {
        error.value = "Escolha o ficheiro Excel (.xlsx) dos exames.";
        return;
    }

    importing.value = true;
    report.value = null;

    try {
        const formData = new FormData();
        formData.append("file", file.value);

        if (autoPublish.value) {
            formData.append("publish", "1");
        }

        const response = await api.post(
            "/exams/import-excel",
            formData
        );

        report.value = response.data.report;
        success.value =
            response.data.message ||
            "Ficheiro importado com sucesso.";

        clearFile();
    } catch (err) {
        console.error("Erro na importação do Excel:", err);
        error.value =
            err.response?.data?.message ||
            "Não foi possível importar o ficheiro Excel.";
    } finally {
        importing.value = false;
    }
};

// =====================================================
// APRESENTAÇÃO
// =====================================================

const summary = computed(() => report.value || null);

const statusLabel = (status) => {
    const labels = {
        published: "Publicado",
        review: "Em revisão",
        draft: "Rascunho",
        inactive: "Inactivo",
        erro: "Erro"
    };

    return labels[status] || status;
};

const statusClass = (status) => {
    const classes = {
        published: "text-bg-success",
        review: "text-bg-warning",
        draft: "text-bg-secondary",
        inactive: "text-bg-secondary",
        erro: "text-bg-danger"
    };

    return classes[status] || "text-bg-light";
};
</script>

<template>
    <div>
        <!-- CABEÇALHO -->
        <div class="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-2">
            <div>
                <h2 class="fw-bold mb-1">Importar exames por Excel</h2>

                <p class="text-muted mb-0">
                    Um ficheiro com todos os exames: título, questões,
                    alíneas A–E e respostas. A importação divide tudo
                    pelas tabelas de exames, questões e alternativas.
                </p>
            </div>

            <router-link to="/exams" class="btn btn-outline-primary">
                <i class="bi bi-journal-text me-2"></i>
                Ver exames
            </router-link>
        </div>

        <!-- ALERTAS -->
        <div v-if="success" class="alert alert-success alert-dismissible fade show">
            <i class="bi bi-check-circle me-2"></i>
            {{ success }}
            <button type="button" class="btn-close" @click="success = ''"></button>
        </div>

        <div v-if="error" class="alert alert-danger alert-dismissible fade show">
            <i class="bi bi-exclamation-triangle me-2"></i>
            {{ error }}
            <button type="button" class="btn-close" @click="error = ''"></button>
        </div>

        <!-- UPLOAD -->
        <div class="card border-0 shadow-sm mb-4">
            <div class="card-body">
                <div class="row g-4 align-items-end">
                    <div class="col-lg-7">
                        <label class="form-label fw-semibold">
                            <i class="bi bi-file-earmark-excel me-2"></i>
                            Ficheiro Excel (.xlsx)
                        </label>

                        <input
                            :key="inputKey"
                            type="file"
                            class="form-control"
                            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                            :disabled="importing"
                            @change="onPickFile"
                        />

                        <div class="form-text">
                            A primeira linha deve ter o cabeçalho
                            (Exame, Universidade, Disciplina, Ano, Questão,
                            Enunciado, Opção A–E, Resposta).
                        </div>
                    </div>

                    <div class="col-lg-5 d-flex flex-wrap gap-2">
                        <button
                            type="button"
                            class="btn btn-outline-success"
                            :disabled="downloading"
                            @click="downloadTemplate"
                        >
                            <span
                                v-if="downloading"
                                class="spinner-border spinner-border-sm me-2"
                            ></span>
                            <i v-else class="bi bi-download me-2"></i>
                            Descarregar modelo
                        </button>

                        <button
                            type="button"
                            class="btn btn-primary"
                            :disabled="importing || !file"
                            @click="importExcel"
                        >
                            <span
                                v-if="importing"
                                class="spinner-border spinner-border-sm me-2"
                            ></span>
                            <i v-else class="bi bi-upload me-2"></i>
                            Importar exames
                        </button>
                    </div>
                </div>

                <div class="form-check mt-3">
                    <input
                        id="autoPublish"
                        v-model="autoPublish"
                        class="form-check-input"
                        type="checkbox"
                        :disabled="importing"
                    />

                    <label class="form-check-label" for="autoPublish">
                        Publicar automaticamente os exames importados
                    </label>

                    <div class="form-text">
                        Sem esta opção, os exames ficam em revisão e podem
                        ser publicados na página de exames.
                    </div>
                </div>

                <div v-if="importing" class="alert alert-info d-flex align-items-center mt-3 mb-0">
                    <div class="spinner-border spinner-border-sm me-3"></div>
                    A ler o ficheiro e a distribuir as questões pela base de dados...
                </div>
            </div>
        </div>

        <!-- COMO PREENCHER -->
        <div v-if="!summary" class="card border-0 shadow-sm mb-4">
            <div class="card-header bg-white py-3">
                <h6 class="mb-0 fw-semibold">
                    <i class="bi bi-info-circle me-2"></i>
                    Como preencher o ficheiro
                </h6>
            </div>

            <div class="card-body">
                <div class="table-responsive">
                    <table class="table table-sm align-middle mb-0">
                        <thead>
                            <tr>
                                <th style="width: 190px;">Coluna</th>
                                <th>Descrição</th>
                            </tr>
                        </thead>

                        <tbody>
                            <tr>
                                <td><strong>Exame</strong></td>
                                <td>
                                    Título completo, ex.:
                                    “Exame de Admissão Matemática 2025”.
                                    Linhas com o mesmo título formam um exame.
                                </td>
                            </tr>
                            <tr>
                                <td><strong>Universidade</strong></td>
                                <td>Sigla ou nome (UEM, UP, ISCISA…).</td>
                            </tr>
                            <tr>
                                <td><strong>Disciplina</strong></td>
                                <td>Matemática, Biologia, História…</td>
                            </tr>
                            <tr>
                                <td><strong>Ano</strong></td>
                                <td>Ano do exame.</td>
                            </tr>
                            <tr>
                                <td><strong>Questão</strong></td>
                                <td>
                                    Número da questão. Se ficar vazio, é
                                    numerada pela ordem das linhas.
                                </td>
                            </tr>
                            <tr>
                                <td><strong>Enunciado</strong></td>
                                <td>Texto da questão.</td>
                            </tr>
                            <tr>
                                <td><strong>Opção A–E</strong></td>
                                <td>Texto de cada alínea (mínimo duas).</td>
                            </tr>
                            <tr>
                                <td><strong>Resposta</strong></td>
                                <td>
                                    Letra da alternativa correcta (A–E)
                                    ou o texto exacto da opção.
                                </td>
                            </tr>
                            <tr>
                                <td><strong>Tópico</strong></td>
                                <td>Tema da questão; vazio usa “Geral”.</td>
                            </tr>
                            <tr>
                                <td><strong>Explicação / Dificuldade / Pontos</strong></td>
                                <td>Opcionais.</td>
                            </tr>
                            <tr>
                                <td><strong>Duração</strong></td>
                                <td>Duração do exame em minutos.</td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </div>

        <!-- RELATÓRIO -->
        <template v-if="summary">
            <div class="row g-3 mb-4">
                <div class="col-6 col-lg-3">
                    <div class="card border-0 shadow-sm h-100">
                        <div class="card-body">
                            <div class="text-muted small">Exames no ficheiro</div>
                            <div class="fs-3 fw-bold">{{ summary.total_exames }}</div>
                        </div>
                    </div>
                </div>

                <div class="col-6 col-lg-3">
                    <div class="card border-0 shadow-sm h-100">
                        <div class="card-body">
                            <div class="text-muted small">Criados</div>
                            <div class="fs-3 fw-bold text-success">
                                {{ summary.exames_criados }}
                            </div>
                        </div>
                    </div>
                </div>

                <div class="col-6 col-lg-3">
                    <div class="card border-0 shadow-sm h-100">
                        <div class="card-body">
                            <div class="text-muted small">Atualizados</div>
                            <div class="fs-3 fw-bold text-primary">
                                {{ summary.exames_atualizados }}
                            </div>
                        </div>
                    </div>
                </div>

                <div class="col-6 col-lg-3">
                    <div class="card border-0 shadow-sm h-100">
                        <div class="card-body">
                            <div class="text-muted small">Questões importadas</div>
                            <div class="fs-3 fw-bold">
                                {{ summary.questoes_importadas }}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card border-0 shadow-sm mb-4">
                <div class="card-header bg-white py-3">
                    <h6 class="mb-0 fw-semibold">
                        <i class="bi bi-table me-2"></i>
                        Exames importados
                    </h6>
                </div>

                <div class="table-responsive">
                    <table class="table align-middle mb-0">
                        <thead>
                            <tr>
                                <th>Exame</th>
                                <th>Universidade</th>
                                <th>Disciplina</th>
                                <th>Ano</th>
                                <th class="text-center">Questões</th>
                                <th>Estado</th>
                                <th></th>
                            </tr>
                        </thead>

                        <tbody>
                            <tr v-for="(exam, index) in summary.exams" :key="index">
                                <td>
                                    <div class="fw-semibold">{{ exam.titulo }}</div>

                                    <div v-if="exam.avisos?.length" class="small text-warning-emphasis">
                                        <div v-for="(warning, wi) in exam.avisos" :key="wi">
                                            <i class="bi bi-info-circle me-1"></i>{{ warning }}
                                        </div>
                                    </div>
                                </td>
                                <td>{{ exam.universidade || "—" }}</td>
                                <td>{{ exam.disciplina || "—" }}</td>
                                <td>{{ exam.ano || "—" }}</td>
                                <td class="text-center">{{ exam.questoes }}</td>
                                <td>
                                    <span class="badge" :class="statusClass(exam.estado)">
                                        {{ statusLabel(exam.estado) }}
                                    </span>
                                </td>
                                <td class="text-end">
                                    <router-link
                                        v-if="exam.id"
                                        :to="`/exams/${exam.id}/questions`"
                                        class="btn btn-sm btn-outline-primary"
                                    >
                                        Ver questões
                                    </router-link>
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>

            <div v-if="summary.errors?.length" class="card border-0 shadow-sm">
                <div class="card-header bg-white py-3">
                    <h6 class="mb-0 fw-semibold text-danger">
                        <i class="bi bi-exclamation-triangle me-2"></i>
                        Linhas ignoradas ({{ summary.errors.length }})
                    </h6>
                </div>

                <ul class="list-group list-group-flush">
                    <li
                        v-for="(item, index) in summary.errors"
                        :key="index"
                        class="list-group-item"
                    >
                        <span class="badge text-bg-light me-2">
                            Linha {{ item.linha }}
                        </span>
                        {{ item.mensagem }}
                    </li>
                </ul>
            </div>
        </template>
    </div>
</template>
