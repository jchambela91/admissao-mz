<script setup>
import { computed, onMounted, reactive, ref } from "vue";
import { useRouter } from "vue-router";
import api from "../../services/api.js";
import ClientHeader from "../../components/client/ClientHeader.vue";
import ClientSidebar from "../../components/client/ClientSidebar.vue";

const router = useRouter();

const loading = ref(true);
const locked = ref(false);
const error = ref("");
const success = ref("");
const overview = ref(null);
const search = ref("");
const levelFilter = ref("");
const locationFilter = ref("");
const selected = ref(null);
const mode = ref("detail");
const applying = ref(false);
const applyError = ref("");

const applyForm = reactive({
    motivation: "",
    average: ""
});

const statusLabels = {
    submitted: "Submetida",
    under_review: "Em análise",
    approved: "Aprovada",
    rejected: "Não seleccionada"
};

const statusClasses = {
    submitted: "status-submitted",
    under_review: "status-review",
    approved: "status-approved",
    rejected: "status-rejected"
};

const scholarships = computed(() => overview.value?.scholarships || []);

const locations = computed(() => {
    const values = new Set();
    scholarships.value.forEach((item) => {
        if (item.location) values.add(item.location);
    });
    return [...values].sort();
});

const levels = computed(() => {
    const values = new Set();
    scholarships.value.forEach((item) => {
        if (item.level) values.add(item.level);
    });
    return [...values].sort();
});

const filtered = computed(() => {
    const term = search.value.trim().toLowerCase();

    return scholarships.value.filter((item) => {
        const matchesTerm = !term || [item.title, item.provider, item.description, item.location]
            .filter(Boolean)
            .some((value) => String(value).toLowerCase().includes(term));
        const matchesLevel = !levelFilter.value || item.level === levelFilter.value;
        const matchesLocation = !locationFilter.value || item.location === locationFilter.value;

        return matchesTerm && matchesLevel && matchesLocation;
    });
});

const applications = computed(() => overview.value?.applications || []);

const formatDate = (value) => {
    if (!value) return "Sem prazo definido";
    return new Date(`${value}T00:00:00`).toLocaleDateString("pt-MZ", {
        day: "2-digit",
        month: "long",
        year: "numeric"
    });
};

const deadlineLabel = (item) => {
    if (item.deadline === null || item.deadline === undefined) return "Sem prazo definido";
    if (item.is_expired) return "Prazo terminado";
    if (item.days_left === 0) return "Termina hoje";
    if (item.days_left === 1) return "Termina amanhã";
    if (item.days_left > 1) return `Termina em ${item.days_left} dias`;
    return formatDate(item.deadline);
};

const deadlineClass = (item) => {
    if (item.is_expired) return "deadline-over";
    if (item.days_left !== null && item.days_left <= 7) return "deadline-soon";
    return "deadline-ok";
};

const load = async (silent = false) => {
    if (!silent) loading.value = true;
    error.value = "";

    try {
        const response = await api.get("/scholarships/me");
        overview.value = response.data;
        locked.value = false;
    } catch (err) {
        if (err.response?.status === 403) {
            locked.value = true;
        } else {
            error.value = err.response?.data?.message || "Não foi possível carregar as bolsas.";
        }
    } finally {
        if (!silent) loading.value = false;
    }
};

const openDetail = (item) => {
    selected.value = item;
    mode.value = "detail";
    applyError.value = "";
    document.body.style.overflow = "hidden";
};

const openApply = (item) => {
    selected.value = item;
    mode.value = "apply";
    applyError.value = "";
    applyForm.motivation = "";
    applyForm.average = "";
    document.body.style.overflow = "hidden";
};

const closeModal = () => {
    selected.value = null;
    mode.value = "detail";
    applyError.value = "";
    document.body.style.overflow = "";
};

const submitApplication = async () => {
    applyError.value = "";

    if (!selected.value) return;

    if (applyForm.motivation.trim().length < 30) {
        applyError.value = "Escreva uma motivação com pelo menos 30 caracteres.";
        return;
    }

    if (applyForm.average !== "" && (Number(applyForm.average) < 0 || Number(applyForm.average) > 20)) {
        applyError.value = "A média deve estar entre 0 e 20 valores.";
        return;
    }

    applying.value = true;

    try {
        const response = await api.post(`/scholarships/${selected.value.id}/apply`, {
            motivation: applyForm.motivation.trim(),
            average: applyForm.average === "" ? null : Number(applyForm.average)
        });

        const application = {
            ...response.data.application,
            scholarship: selected.value
        };
        const item = scholarships.value.find((scholarship) => scholarship.id === selected.value.id);

        if (item) item.application = application;
        if (overview.value) {
            overview.value.applications = [application, ...(overview.value.applications || [])];
            overview.value.stats.applications = overview.value.applications.length;
        }

        success.value = response.data.message || "Candidatura submetida com sucesso.";
        closeModal();
        window.setTimeout(() => { success.value = ""; }, 5000);
    } catch (err) {
        applyError.value = err.response?.data?.message || "Não foi possível submeter a candidatura.";
    } finally {
        applying.value = false;
    }
};

onMounted(load);
</script>

<template>
    <div class="scholarships-page">
        <ClientHeader />

        <div class="dashboard-layout">
            <ClientSidebar active="scholarships" />

            <main class="scholarships-content">
                <!-- PAYWALL -->
                <section v-if="locked" class="lock-panel">
                    <span class="lock-icon"><i class="bi bi-lock-fill"></i></span>
                    <h1>Painel de Bolsas bloqueado</h1>
                    <p>
                        Este painel faz parte do pacote de Bolsas de Estudo.
                        Active o acesso com M-Pesa para consultar as bolsas publicadas e candidatar-se.
                    </p>
                    <router-link :to="{ name: 'ScholarshipsGate' }" class="btn lock-button">
                        <i class="bi bi-phone me-2"></i>
                        Desbloquear com M-Pesa
                    </router-link>
                </section>

                <template v-else>
                    <section class="page-hero">
                        <div>
                            <span class="hero-label">BOLSAS DE ESTUDO</span>
                            <h1>Oportunidades para o seu futuro</h1>
                            <p>Consulte as bolsas publicadas pela equipa ADMISSÃO MZ e acompanhe as suas candidaturas.</p>
                        </div>
                        <span class="hero-icon"><i class="bi bi-award-fill"></i></span>
                    </section>

                    <div v-if="error" class="alert alert-danger">{{ error }}</div>
                    <div v-if="success" class="alert alert-success d-flex align-items-center gap-2">
                        <i class="bi bi-check-circle-fill"></i>
                        {{ success }}
                    </div>

                    <div v-if="loading" class="loading-state">
                        <span class="spinner-border text-primary"></span>
                        <p>A carregar bolsas...</p>
                    </div>

                    <template v-else-if="overview">
                        <section class="stats-grid">
                            <div class="stat-card">
                                <span class="stat-icon blue"><i class="bi bi-award"></i></span>
                                <div><strong>{{ overview.stats.published }}</strong><small>Bolsas publicadas</small></div>
                            </div>
                            <div class="stat-card">
                                <span class="stat-icon teal"><i class="bi bi-send"></i></span>
                                <div><strong>{{ overview.stats.applications }}</strong><small>Candidaturas submetidas</small></div>
                            </div>
                            <div class="stat-card">
                                <span class="stat-icon green"><i class="bi bi-check2-circle"></i></span>
                                <div><strong>{{ overview.stats.approved }}</strong><small>Candidaturas aprovadas</small></div>
                            </div>
                        </section>

                        <section class="filters">
                            <div class="search-field">
                                <i class="bi bi-search"></i>
                                <input v-model="search" type="search" placeholder="Procurar bolsa, instituição ou local...">
                            </div>
                            <select v-model="levelFilter" class="form-select">
                                <option value="">Todos os níveis</option>
                                <option v-for="level in levels" :key="level" :value="level">{{ level }}</option>
                            </select>
                            <select v-model="locationFilter" class="form-select">
                                <option value="">Todas as localizações</option>
                                <option v-for="location in locations" :key="location" :value="location">{{ location }}</option>
                            </select>
                        </section>

                        <div v-if="filtered.length === 0" class="empty-state">
                            <i class="bi bi-inbox"></i>
                            <h3>Nenhuma bolsa encontrada</h3>
                            <p v-if="scholarships.length === 0">Ainda não existem bolsas publicadas. Volte em breve.</p>
                            <p v-else>Experimente limpar os filtros de pesquisa.</p>
                        </div>

                        <section v-else class="scholarship-grid">
                            <article v-for="item in filtered" :key="item.id" class="scholarship-card" @click="openDetail(item)">
                                <div class="card-top">
                                    <span v-if="item.featured" class="featured-badge"><i class="bi bi-star-fill"></i> Destaque</span>
                                    <span v-else class="provider-badge">{{ item.provider }}</span>
                                    <span v-if="item.application" class="application-badge" :class="statusClasses[item.application.status]">
                                        {{ statusLabels[item.application.status] }}
                                    </span>
                                </div>

                                <h2>{{ item.title }}</h2>
                                <p class="card-provider">{{ item.provider }}</p>
                                <p class="card-description">{{ item.description }}</p>

                                <div class="card-meta">
                                    <span v-if="item.location"><i class="bi bi-geo-alt"></i>{{ item.location }}</span>
                                    <span v-if="item.level"><i class="bi bi-mortarboard"></i>{{ item.level }}</span>
                                    <span v-if="item.funding"><i class="bi bi-cash-stack"></i>{{ item.funding }}</span>
                                </div>

                                <div class="card-footer">
                                    <span class="deadline" :class="deadlineClass(item)">
                                        <i class="bi bi-calendar-event"></i>
                                        {{ deadlineLabel(item) }}
                                    </span>
                                    <button
                                        v-if="!item.application && !item.is_expired"
                                        class="card-action"
                                        type="button"
                                        @click.stop="openApply(item)"
                                    >
                                        Candidatar-me
                                        <i class="bi bi-arrow-right"></i>
                                    </button>
                                    <span v-else-if="item.is_expired" class="card-closed">Fechada</span>
                                    <button v-else class="card-action ghost" type="button" @click.stop="openDetail(item)">
                                        Ver candidatura
                                    </button>
                                </div>
                            </article>
                        </section>

                        <section class="applications-section">
                            <div class="section-heading">
                                <div>
                                    <span>AS MINHAS CANDIDATURAS</span>
                                    <h2>Acompanhe o estado</h2>
                                </div>
                                <span class="count-badge">{{ applications.length }}</span>
                            </div>

                            <div v-if="applications.length === 0" class="empty-applications">
                                <i class="bi bi-send"></i>
                                <p>Ainda não submeteu nenhuma candidatura. Escolha uma bolsa acima para começar.</p>
                            </div>

                            <div v-else class="application-list">
                                <div v-for="application in applications" :key="application.id" class="application-row">
                                    <div class="application-main">
                                        <strong>{{ application.scholarship?.title || "Bolsa" }}</strong>
                                        <small>{{ application.scholarship?.provider }} · {{ formatDate(application.createdAt?.slice(0, 10)) }}</small>
                                    </div>
                                    <span class="application-status" :class="statusClasses[application.status]">
                                        {{ statusLabels[application.status] }}
                                    </span>
                                </div>
                            </div>
                        </section>
                    </template>
                </template>
            </main>
        </div>

        <!-- MODAL -->
        <Teleport to="body">
            <div v-if="selected" class="modal-backdrop" @click.self="closeModal">
                <div class="scholarship-modal" role="dialog" aria-modal="true">
                    <button class="modal-close" type="button" aria-label="Fechar" @click="closeModal">
                        <i class="bi bi-x-lg"></i>
                    </button>

                    <template v-if="mode === 'detail'">
                        <span class="modal-provider">{{ selected.provider }}</span>
                        <h2>{{ selected.title }}</h2>

                        <div class="modal-meta">
                            <span v-if="selected.location"><i class="bi bi-geo-alt"></i>{{ selected.location }}</span>
                            <span v-if="selected.level"><i class="bi bi-mortarboard"></i>{{ selected.level }}</span>
                            <span class="deadline" :class="deadlineClass(selected)"><i class="bi bi-calendar-event"></i>{{ deadlineLabel(selected) }}</span>
                        </div>

                        <div class="modal-section">
                            <h3>Descrição</h3>
                            <p>{{ selected.description }}</p>
                        </div>
                        <div v-if="selected.eligibility" class="modal-section">
                            <h3>Requisitos de elegibilidade</h3>
                            <p class="pre-line">{{ selected.eligibility }}</p>
                        </div>
                        <div v-if="selected.benefits" class="modal-section">
                            <h3>O que a bolsa cobre</h3>
                            <p class="pre-line">{{ selected.benefits }}</p>
                        </div>
                        <div v-if="selected.funding" class="modal-section">
                            <h3>Financiamento</h3>
                            <p>{{ selected.funding }}</p>
                        </div>

                        <div class="modal-actions">
                            <a v-if="selected.apply_url" :href="selected.apply_url" target="_blank" rel="noopener noreferrer" class="btn btn-outline-primary">
                                <i class="bi bi-box-arrow-up-right me-2"></i>
                                Página oficial
                            </a>

                            <button
                                v-if="!selected.application && !selected.is_expired"
                                class="btn btn-primary"
                                type="button"
                                @click="openApply(selected)"
                            >
                                Candidatar-me
                            </button>

                            <span v-else-if="selected.application" class="modal-status" :class="statusClasses[selected.application.status]">
                                Candidatura {{ statusLabels[selected.application.status].toLowerCase() }}
                            </span>
                        </div>
                    </template>

                    <template v-else>
                        <span class="modal-provider">CANDIDATURA</span>
                        <h2>{{ selected.title }}</h2>
                        <p class="apply-intro">
                            Explique porque se candidata a esta bolsa. Esta informação será enviada à equipa responsável.
                        </p>

                        <div v-if="applyError" class="alert alert-danger py-2 small">{{ applyError }}</div>

                        <form @submit.prevent="submitApplication">
                            <div class="mb-3">
                                <label class="form-label">Motivação *</label>
                                <textarea
                                    v-model="applyForm.motivation"
                                    class="form-control"
                                    rows="6"
                                    maxlength="4000"
                                    placeholder="Fale sobre o seu percurso, objectivos e porque merece esta bolsa..."
                                ></textarea>
                                <small class="text-muted">{{ applyForm.motivation.length }}/4000</small>
                            </div>

                            <div class="mb-4">
                                <label class="form-label">Média de conclusão <span class="text-muted">(opcional)</span></label>
                                <div class="input-group">
                                    <input v-model="applyForm.average" class="form-control" type="number" min="0" max="20" step="0.01" placeholder="Ex.: 16.5">
                                    <span class="input-group-text">/ 20</span>
                                </div>
                            </div>

                            <div class="modal-actions">
                                <button class="btn btn-outline-secondary" type="button" @click="mode = 'detail'">Voltar</button>
                                <button class="btn btn-primary" type="submit" :disabled="applying">
                                    <span v-if="applying" class="spinner-border spinner-border-sm me-2"></span>
                                    Submeter candidatura
                                </button>
                            </div>
                        </form>
                    </template>
                </div>
            </div>
        </Teleport>
    </div>
</template>

<style scoped>
.scholarships-page {
    min-height: 100vh;
    background: #f3f8fb;
    color: #1f2937;
}

.dashboard-layout {
    display: flex;
    align-items: flex-start;
}

.scholarships-content {
    flex: 1;
    min-width: 0;
    padding: 22px 24px 48px;
}

.page-hero {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 20px;
    padding: 28px;
    margin-bottom: 20px;
    border-radius: 20px;
    color: #fff;
    background:
        radial-gradient(circle at 88% 20%, rgba(49, 156, 142, 0.55), transparent 45%),
        linear-gradient(120deg, #173653, #2d607e);
    box-shadow: 0 16px 34px rgba(23, 54, 83, 0.18);
}

.hero-label {
    font-size: 0.66rem;
    font-weight: 800;
    letter-spacing: 1.4px;
    color: #8fd8cf;
}

.page-hero h1 {
    margin: 6px 0 6px;
    font-size: clamp(1.5rem, 2.6vw, 2.1rem);
    font-weight: 800;
}

.page-hero p {
    max-width: 620px;
    margin: 0;
    color: #d8e7f1;
    font-size: 0.88rem;
}

.hero-icon {
    display: grid;
    width: 74px;
    height: 74px;
    flex: 0 0 auto;
    place-items: center;
    border-radius: 22px;
    background: rgba(255, 255, 255, 0.14);
    font-size: 1.9rem;
}

.stats-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 14px;
    margin-bottom: 20px;
}

.stat-card {
    display: flex;
    align-items: center;
    gap: 13px;
    padding: 16px 18px;
    border: 1px solid #e6edf2;
    border-radius: 14px;
    background: #fff;
}

.stat-icon {
    display: grid;
    width: 44px;
    height: 44px;
    place-items: center;
    border-radius: 12px;
    font-size: 1.1rem;
}

.stat-icon.blue { color: #2d607e; background: #eaf4f8; }
.stat-icon.teal { color: #319c8e; background: #e8f7f4; }
.stat-icon.green { color: #198754; background: #e5f8ee; }

.stat-card strong,
.stat-card small {
    display: block;
}

.stat-card strong {
    font-size: 1.25rem;
    font-weight: 800;
    line-height: 1.1;
}

.stat-card small {
    color: #6c8294;
    font-size: 0.72rem;
}

.filters {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 190px 190px;
    gap: 10px;
    margin-bottom: 18px;
}

.search-field {
    position: relative;
}

.search-field i {
    position: absolute;
    top: 50%;
    left: 13px;
    color: #8a9dae;
    transform: translateY(-50%);
}

.search-field input {
    width: 100%;
    height: 42px;
    padding: 0 14px 0 38px;
    border: 1px solid #dbe5ec;
    border-radius: 10px;
    background: #fff;
    font-size: 0.84rem;
    outline: none;
}

.search-field input:focus {
    border-color: #319c8e;
    box-shadow: 0 0 0 3px rgba(49, 156, 142, 0.12);
}

.filters .form-select {
    height: 42px;
    border-color: #dbe5ec;
    font-size: 0.8rem;
}

.scholarship-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(310px, 1fr));
    gap: 16px;
    margin-bottom: 28px;
}

.scholarship-card {
    display: flex;
    flex-direction: column;
    padding: 20px;
    border: 1px solid #e6edf2;
    border-radius: 16px;
    background: #fff;
    cursor: pointer;
    transition: transform 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease;
}

.scholarship-card:hover {
    transform: translateY(-3px);
    border-color: #cfe2ec;
    box-shadow: 0 16px 32px rgba(23, 54, 83, 0.09);
}

.card-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 12px;
}

.provider-badge {
    overflow: hidden;
    color: #6c8294;
    font-size: 0.66rem;
    font-weight: 750;
    text-overflow: ellipsis;
    text-transform: uppercase;
    letter-spacing: 0.6px;
    white-space: nowrap;
}

.featured-badge {
    padding: 4px 9px;
    border-radius: 999px;
    color: #8a5a12;
    background: #fff3d9;
    font-size: 0.64rem;
    font-weight: 750;
}

.application-badge,
.application-status,
.modal-status {
    padding: 4px 9px;
    border-radius: 999px;
    font-size: 0.64rem;
    font-weight: 750;
    white-space: nowrap;
}

.status-submitted { color: #205c82; background: #e8f3fa; }
.status-review { color: #8a5a12; background: #fff3d9; }
.status-approved { color: #146c43; background: #e5f8ee; }
.status-rejected { color: #b42318; background: #fdecea; }

.scholarship-card h2 {
    margin: 0 0 4px;
    font-size: 1.02rem;
    font-weight: 780;
    line-height: 1.35;
}

.card-provider {
    margin-bottom: 8px;
    color: #319c8e;
    font-size: 0.76rem;
    font-weight: 700;
}

.card-description {
    display: -webkit-box;
    overflow: hidden;
    margin-bottom: 14px;
    color: #6c8294;
    font-size: 0.78rem;
    line-height: 1.55;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 3;
}

.card-meta {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 12px;
    margin-bottom: 14px;
    color: #5b7285;
    font-size: 0.72rem;
}

.card-meta i {
    margin-right: 4px;
    color: #8a9dae;
}

.card-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    margin-top: auto;
    padding-top: 14px;
    border-top: 1px solid #eef3f7;
}

.deadline {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-size: 0.7rem;
    font-weight: 650;
}

.deadline-ok { color: #5b7285; }
.deadline-soon { color: #b26a00; }
.deadline-over { color: #b42318; }

.card-action {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    border: 0;
    padding: 6px 10px;
    border-radius: 8px;
    color: #fff;
    background: #2d607e;
    font-size: 0.72rem;
    font-weight: 700;
}

.card-action:hover { background: #234d68; }

.card-action.ghost {
    color: #2d607e;
    background: #eef6fa;
}

.card-closed {
    color: #98a2b3;
    font-size: 0.72rem;
    font-weight: 650;
}

.applications-section {
    padding: 22px;
    border: 1px solid #e6edf2;
    border-radius: 16px;
    background: #fff;
}

.section-heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 14px;
}

.section-heading span {
    color: #8a9dae;
    font-size: 0.62rem;
    font-weight: 800;
    letter-spacing: 1.2px;
}

.section-heading h2 {
    margin: 3px 0 0;
    font-size: 1.1rem;
    font-weight: 780;
}

.count-badge {
    display: grid;
    width: 30px;
    height: 30px;
    place-items: center;
    border-radius: 50%;
    color: #2d607e !important;
    background: #eef6fa;
    font-size: 0.78rem !important;
    font-weight: 800;
    letter-spacing: 0 !important;
}

.application-list {
    display: flex;
    flex-direction: column;
}

.application-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 12px 0;
    border-top: 1px solid #eef3f7;
}

.application-row:first-child {
    border-top: 0;
}

.application-main strong,
.application-main small {
    display: block;
}

.application-main strong {
    font-size: 0.84rem;
}

.application-main small {
    color: #7a8f9f;
    font-size: 0.7rem;
}

.empty-applications {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 14px;
    border-radius: 12px;
    color: #6c8294;
    background: #f7fafc;
    font-size: 0.8rem;
}

.empty-applications i {
    font-size: 1.2rem;
    color: #8a9dae;
}

.empty-applications p {
    margin: 0;
}

.empty-state,
.loading-state {
    padding: 50px 20px;
    text-align: center;
    color: #6c8294;
}

.empty-state i {
    font-size: 2.4rem;
    color: #c3d1db;
}

.empty-state h3 {
    margin: 10px 0 4px;
    font-size: 1rem;
    font-weight: 750;
}

.empty-state p,
.loading-state p {
    margin: 0;
    font-size: 0.82rem;
}

.loading-state p {
    margin-top: 8px;
}

.lock-panel {
    max-width: 560px;
    margin: 60px auto;
    padding: 38px;
    border: 1px solid #e6edf2;
    border-radius: 20px;
    background: #fff;
    box-shadow: 0 20px 45px rgba(23, 54, 83, 0.09);
    text-align: center;
}

.lock-icon {
    display: grid;
    width: 70px;
    height: 70px;
    margin: 0 auto 16px;
    place-items: center;
    border-radius: 50%;
    color: #2d607e;
    background: #eef6fa;
    font-size: 1.7rem;
}

.lock-panel h1 {
    font-size: 1.4rem;
    font-weight: 800;
}

.lock-panel p {
    color: #6c8294;
    font-size: 0.86rem;
    line-height: 1.6;
}

.lock-button {
    display: inline-flex;
    align-items: center;
    margin-top: 8px;
    padding: 10px 20px;
    border: 0;
    border-radius: 10px;
    color: #fff;
    background: #e32227;
    font-size: 0.84rem;
    font-weight: 750;
}

/* MODAL */
.modal-backdrop {
    position: fixed;
    inset: 0;
    z-index: 2000;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 20px;
    background: rgba(7, 24, 40, 0.6);
    backdrop-filter: blur(4px);
    overflow-y: auto;
}

.scholarship-modal {
    position: relative;
    width: 100%;
    max-width: 640px;
    max-height: calc(100vh - 40px);
    overflow-y: auto;
    padding: 28px;
    border-radius: 18px;
    background: #fff;
    box-shadow: 0 28px 70px rgba(7, 24, 40, 0.32);
}

.modal-close {
    position: absolute;
    top: 14px;
    right: 14px;
    display: grid;
    width: 32px;
    height: 32px;
    place-items: center;
    border: 0;
    border-radius: 50%;
    color: #5b7285;
    background: #f1f5f8;
}

.modal-provider {
    color: #319c8e;
    font-size: 0.64rem;
    font-weight: 800;
    letter-spacing: 1.1px;
    text-transform: uppercase;
}

.scholarship-modal h2 {
    margin: 5px 50px 10px 0;
    font-size: 1.35rem;
    font-weight: 800;
    line-height: 1.3;
}

.modal-meta {
    display: flex;
    flex-wrap: wrap;
    gap: 7px 16px;
    margin-bottom: 18px;
    color: #5b7285;
    font-size: 0.76rem;
}

.modal-meta i {
    margin-right: 4px;
    color: #8a9dae;
}

.modal-section {
    margin-bottom: 16px;
}

.modal-section h3 {
    margin-bottom: 5px;
    font-size: 0.74rem;
    font-weight: 800;
    letter-spacing: 0.8px;
    text-transform: uppercase;
    color: #2d607e;
}

.modal-section p {
    margin: 0;
    color: #52697a;
    font-size: 0.84rem;
    line-height: 1.65;
}

.pre-line {
    white-space: pre-line;
}

.modal-actions {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 10px;
    margin-top: 20px;
    padding-top: 16px;
    border-top: 1px solid #eef3f7;
    flex-wrap: wrap;
}

.modal-actions .btn {
    font-size: 0.82rem;
    font-weight: 650;
}

.apply-intro {
    color: #6c8294;
    font-size: 0.84rem;
}

@media (max-width: 992px) {
    .scholarships-content {
        padding: 16px 16px 40px;
    }

    .filters {
        grid-template-columns: 1fr;
    }

    .stats-grid {
        grid-template-columns: 1fr;
    }
}

@media (max-width: 575px) {
    .page-hero {
        padding: 22px;
    }

    .hero-icon {
        display: none;
    }

    .scholarship-modal {
        padding: 22px 18px;
    }
}
</style>
