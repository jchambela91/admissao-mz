<script setup>
import { computed, onMounted, reactive, ref } from "vue";
import api from "../services/api.js";

const videos = ref([]);
const loading = ref(true);
const error = ref("");
const success = ref("");
const saving = ref(false);
const showForm = ref(false);
const editingId = ref(null);
const deletingId = ref(null);

const form = reactive({
    title: "",
    description: "",
    video_url: "",
    thumbnail_url: "",
    duration_seconds: 60,
    status: "draft",
    sort_order: 0
});

const published = computed(() => videos.value.filter((video) => video.status === "published").length);

const flash = (message) => {
    success.value = message;
    window.setTimeout(() => { success.value = ""; }, 4000);
};

const resetForm = () => {
    Object.assign(form, {
        title: "",
        description: "",
        video_url: "",
        thumbnail_url: "",
        duration_seconds: 60,
        status: "draft",
        sort_order: 0
    });
    editingId.value = null;
    showForm.value = false;
};

const load = async () => {
    loading.value = true;
    error.value = "";

    try {
        const response = await api.get("/promo-videos");
        videos.value = response.data.videos || [];
    } catch (err) {
        error.value = err.response?.data?.message || "Não foi possível carregar os vídeos.";
    } finally {
        loading.value = false;
    }
};

const edit = (video) => {
    editingId.value = video.id;
    Object.assign(form, {
        title: video.title,
        description: video.description || "",
        video_url: video.video_url,
        thumbnail_url: video.thumbnail_url || "",
        duration_seconds: video.duration_seconds,
        status: video.status,
        sort_order: video.sort_order
    });
    showForm.value = true;
};

const save = async () => {
    error.value = "";

    if (!form.title.trim() || form.title.trim().length < 3) {
        error.value = "Indique um título com pelo menos 3 caracteres.";
        return;
    }
    if (!/^https?:\/\//i.test(form.video_url.trim()) && !/^\/uploads\//i.test(form.video_url.trim())) {
        error.value = "Indique um link válido para o vídeo (YouTube, Vimeo ou ficheiro MP4).";
        return;
    }
    if (Number(form.duration_seconds) < 1 || Number(form.duration_seconds) > 120) {
        error.value = "O vídeo deve ter no máximo 2 minutos.";
        return;
    }

    saving.value = true;

    try {
        const payload = {
            ...form,
            title: form.title.trim(),
            video_url: form.video_url.trim(),
            thumbnail_url: form.thumbnail_url.trim(),
            duration_seconds: Number(form.duration_seconds),
            sort_order: Number(form.sort_order)
        };

        if (editingId.value) {
            await api.put(`/promo-videos/${editingId.value}`, payload);
            flash("Vídeo actualizado.");
        } else {
            await api.post("/promo-videos", payload);
            flash("Vídeo criado.");
        }

        resetForm();
        await load();
    } catch (err) {
        error.value = err.response?.data?.message || "Não foi possível guardar o vídeo.";
    } finally {
        saving.value = false;
    }
};

const toggleStatus = async (video) => {
    try {
        await api.put(`/promo-videos/${video.id}`, {
            status: video.status === "published" ? "draft" : "published"
        });
        await load();
    } catch (err) {
        error.value = err.response?.data?.message || "Não foi possível alterar o estado.";
    }
};

const remove = async (video) => {
    if (!window.confirm(`Remover o vídeo "${video.title}"?`)) return;

    deletingId.value = video.id;

    try {
        await api.delete(`/promo-videos/${video.id}`);
        flash("Vídeo removido.");
        await load();
    } catch (err) {
        error.value = err.response?.data?.message || "Não foi possível remover o vídeo.";
    } finally {
        deletingId.value = null;
    }
};

const youtubeEmbed = (url) => {
    const match = String(url || "").match(/(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
    return match ? `https://www.youtube.com/embed/${match[1]}` : "";
};

const formatDuration = (seconds) => {
    const value = Number(seconds || 0);
    return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, "0")}`;
};

onMounted(load);
</script>

<template>
    <div class="promos-page">
        <header class="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
            <div>
                <span class="text-primary small fw-bold text-uppercase">Comunicação</span>
                <h1 class="h3 fw-bold mb-1">Mini vídeos promocionais</h1>
                <p class="text-muted mb-0">
                    Publique demonstrações de até 2 minutos no website, no lugar do cartão do assistente.
                </p>
            </div>
            <button class="btn btn-primary" type="button" @click="showForm ? resetForm() : (showForm = true)">
                <i class="bi" :class="showForm ? 'bi-x-lg' : 'bi-plus-lg'"></i>
                {{ showForm ? "Cancelar" : "Novo vídeo" }}
            </button>
        </header>

        <div v-if="error" class="alert alert-danger">{{ error }}</div>
        <div v-if="success" class="alert alert-success">{{ success }}</div>

        <div class="row g-3 mb-4">
            <div class="col-sm-4">
                <div class="stat-card"><small>Total</small><strong>{{ videos.length }}</strong></div>
            </div>
            <div class="col-sm-4">
                <div class="stat-card"><small>Publicados</small><strong>{{ published }}</strong></div>
            </div>
            <div class="col-sm-4">
                <div class="stat-card"><small>Duração máxima</small><strong>2 min</strong></div>
            </div>
        </div>

        <section v-if="showForm" class="card border-0 shadow-sm mb-4">
            <div class="card-body p-4">
                <h2 class="h5 fw-bold mb-3">{{ editingId ? "Editar vídeo" : "Publicar novo vídeo" }}</h2>

                <form class="row g-3" @submit.prevent="save">
                    <div class="col-md-7">
                        <label class="form-label">Título *</label>
                        <input v-model="form.title" class="form-control" type="text" placeholder="Ex.: Como funciona um exame na ADMISSÃO MZ">
                    </div>
                    <div class="col-md-5">
                        <label class="form-label">Link do vídeo *</label>
                        <input v-model="form.video_url" class="form-control" type="url" placeholder="https://youtube.com/watch?v=...">
                        <small class="text-muted">Aceita YouTube, Vimeo ou link direto .mp4.</small>
                    </div>
                    <div class="col-12">
                        <label class="form-label">Descrição</label>
                        <textarea v-model="form.description" class="form-control" rows="2" placeholder="Uma frase sobre o que o vídeo mostra."></textarea>
                    </div>
                    <div class="col-md-4">
                        <label class="form-label">Miniatura (opcional)</label>
                        <input v-model="form.thumbnail_url" class="form-control" type="url" placeholder="https://...">
                    </div>
                    <div class="col-md-2">
                        <label class="form-label">Duração (s)</label>
                        <input v-model.number="form.duration_seconds" class="form-control" type="number" min="1" max="120">
                    </div>
                    <div class="col-md-2">
                        <label class="form-label">Ordem</label>
                        <input v-model.number="form.sort_order" class="form-control" type="number">
                    </div>
                    <div class="col-md-4">
                        <label class="form-label">Estado</label>
                        <select v-model="form.status" class="form-select">
                            <option value="draft">Rascunho</option>
                            <option value="published">Publicado</option>
                        </select>
                    </div>
                    <div class="col-12 d-flex gap-2">
                        <button class="btn btn-primary" type="submit" :disabled="saving">
                            <span v-if="saving" class="spinner-border spinner-border-sm me-2"></span>
                            {{ editingId ? "Guardar alterações" : "Publicar vídeo" }}
                        </button>
                        <button class="btn btn-outline-secondary" type="button" @click="resetForm">Cancelar</button>
                    </div>
                </form>
            </div>
        </section>

        <div v-if="loading" class="text-center py-5"><span class="spinner-border text-primary"></span></div>

        <div v-else-if="!videos.length" class="card border-0 shadow-sm">
            <div class="card-body text-center text-muted py-5">
                Ainda não há vídeos. Publique a primeira demonstração do serviço.
            </div>
        </div>

        <div v-else class="row g-4">
            <div v-for="video in videos" :key="video.id" class="col-md-6 col-xl-4">
                <article class="video-card">
                    <div class="video-preview">
                        <iframe
                            v-if="youtubeEmbed(video.video_url)"
                            :src="youtubeEmbed(video.video_url)"
                            title="Pré-visualização"
                            allowfullscreen
                        ></iframe>
                        <video v-else :src="video.video_url" controls preload="metadata"></video>
                    </div>
                    <div class="video-body">
                        <div class="d-flex justify-content-between gap-2 align-items-start">
                            <h2>{{ video.title }}</h2>
                            <span class="badge" :class="video.status === 'published' ? 'text-bg-success' : 'text-bg-secondary'">
                                {{ video.status === "published" ? "Publicado" : "Rascunho" }}
                            </span>
                        </div>
                        <p>{{ video.description || "Sem descrição." }}</p>
                        <div class="video-meta">
                            <span><i class="bi bi-clock"></i> {{ formatDuration(video.duration_seconds) }}</span>
                            <span><i class="bi bi-sort-numeric-down"></i> {{ video.sort_order }}</span>
                        </div>
                        <div class="video-actions">
                            <button class="btn btn-sm btn-outline-primary" type="button" @click="edit(video)">
                                <i class="bi bi-pencil"></i> Editar
                            </button>
                            <button class="btn btn-sm btn-outline-success" type="button" @click="toggleStatus(video)">
                                <i class="bi" :class="video.status === 'published' ? 'bi-eye-slash' : 'bi-eye'"></i>
                                {{ video.status === "published" ? "Despublicar" : "Publicar" }}
                            </button>
                            <button class="btn btn-sm btn-outline-danger" type="button" :disabled="deletingId === video.id" @click="remove(video)">
                                <i class="bi bi-trash"></i>
                            </button>
                        </div>
                    </div>
                </article>
            </div>
        </div>
    </div>
</template>

<style scoped>
.promos-page { padding: 4px; }
.stat-card { padding: 16px 18px; border: 1px solid #e6edf2; border-radius: 12px; background: #fff; }
.stat-card small { display: block; color: #7a8f9f; font-size: .68rem; font-weight: 700; text-transform: uppercase; letter-spacing: .6px; }
.stat-card strong { color: #173653; font-size: 1.4rem; font-weight: 800; }
.video-card { height: 100%; overflow: hidden; border: 1px solid #e6edf2; border-radius: 14px; background: #fff; box-shadow: 0 8px 22px rgba(23, 54, 83, .06); }
.video-preview { aspect-ratio: 16 / 9; background: #0d1f2e; }
.video-preview iframe, .video-preview video { display: block; width: 100%; height: 100%; border: 0; object-fit: cover; }
.video-body { padding: 15px 16px 16px; }
.video-body h2 { margin: 0; color: #173653; font-size: .96rem; font-weight: 750; }
.video-body p { margin: 6px 0 10px; color: #6c8294; font-size: .78rem; line-height: 1.5; }
.video-meta { display: flex; gap: 12px; color: #8a9dae; font-size: .7rem; }
.video-actions { display: flex; gap: 6px; margin-top: 12px; flex-wrap: wrap; }
</style>
