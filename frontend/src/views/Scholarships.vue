<script setup>
import { computed, onMounted, reactive, ref } from "vue";
import api from "../services/api.js";

const activeTab = ref("scholarships");
const loading = ref(true);
const error = ref("");
const success = ref("");

const scholarships = ref([]);
const applications = ref([]);
const accesses = ref([]);
const panels = ref([]);
const simulated = ref(true);

const showForm = ref(false);
const editingId = ref(null);
const saving = ref(false);
const formError = ref("");
const deletingId = ref(null);
const updatingApplication = ref(null);
const confirmingAccess = ref(null);
const savingSetting = ref(null);

const settingsDraft = reactive({});

const form = reactive({
    title: "",
    provider: "",
    location: "",
    level: "",
    deadline: "",
    funding: "",
    description: "",
    eligibility: "",
    benefits: "",
    apply_url: "",
    status: "draft",
    featured: false
});

const statusLabels = {
    draft: "Rascunho",
    published: "Publicada",
    closed: "Fechada"
};

const statusClasses = {
    draft: "badge-draft",
    published: "badge-published",
    closed: "badge-closed"
};

const applicationStatusLabels = {
    submitted: "Submetida",
    under_review: "Em análise",
    approved: "Aprovada",
    rejected: "Não seleccionada"
};

const levelOptions = ["Licenciatura", "Mestrado", "Doutoramento", "Técnico", "Ensino Médio", "Outro"];

const totalApplications = computed(() => applications.value.length);
const pendingApplications = computed(() => applications.value.filter((item) => ["submitted", "under_review"].includes(item.status)).length);
const publishedCount = computed(() => scholarships.value.filter((item) => item.status === "published").length);
const activeAccesses = computed(() => accesses.value.filter((item) => item.status === "active").length);

const panelLabel = (key) => panels.value.find((item) => item.key === key)?.title || ({
    cv: "Criação de CV",
    solved_exams: "Exames Resolvidos"
}[key] || "Bolsas de Estudo");

const formatCurrency = (value) => Number(value || 0).toLocaleString("pt-MZ", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const formatDate = (value) => {
    if (!value) return "—";
    return new Date(value).toLocaleDateString("pt-MZ", { day: "2-digit", month: "short", year: "numeric" });
};

const flash = (message) => {
    success.value = message;
    window.setTimeout(() => { success.value = ""; }, 4500);
};

const loadScholarships = async () => {
    const response = await api.get("/scholarships/admin/all");
    scholarships.value = response.data.scholarships || [];
};

const loadApplications = async () => {
    const response = await api.get("/scholarships/admin/applications");
    applications.value = response.data.applications || [];
};

const loadAccesses = async () => {
    const response = await api.get("/panels/admin/accesses");
    accesses.value = response.data.accesses || [];
};

const loadPanels = async () => {
    const response = await api.get("/panels");
    panels.value = response.data.panels || [];
    simulated.value = Boolean(response.data.simulated);

    for (const panel of panels.value) {
        settingsDraft[panel.key] = {
            amount: Number(panel.amount),
            subscriber_amount: Number(panel.subscriber_amount || 0),
            active: Boolean(panel.active)
        };
    }
};

const loadAll = async () => {
    loading.value = true;
    error.value = "";

    try {
        await Promise.all([
            loadScholarships(),
            loadApplications(),
            loadAccesses(),
            loadPanels()
        ]);
    } catch (err) {
        error.value = err.response?.data?.message || "Não foi possível carregar os dados do painel.";
    } finally {
        loading.value = false;
    }
};

const resetForm = () => {
    editingId.value = null;
    formError.value = "";
    Object.assign(form, {
        title: "",
        provider: "",
        location: "",
        level: "",
        deadline: "",
        funding: "",
        description: "",
        eligibility: "",
        benefits: "",
        apply_url: "",
        status: "draft",
        featured: false
    });
};

const openCreate = () => {
    resetForm();
    showForm.value = true;
    document.body.style.overflow = "hidden";
};

const openEdit = (scholarship) => {
    editingId.value = scholarship.id;
    formError.value = "";
    Object.assign(form, {
        title: scholarship.title || "",
        provider: scholarship.provider || "",
        location: scholarship.location || "",
        level: scholarship.level || "",
        deadline: scholarship.deadline || "",
        funding: scholarship.funding || "",
        description: scholarship.description || "",
        eligibility: scholarship.eligibility || "",
        benefits: scholarship.benefits || "",
        apply_url: scholarship.apply_url || "",
        status: scholarship.status || "draft",
        featured: Boolean(scholarship.featured)
    });
    showForm.value = true;
    document.body.style.overflow = "hidden";
};

const closeForm = () => {
    showForm.value = false;
    document.body.style.overflow = "";
};

const buildPayload = () => ({
    title: form.title.trim(),
    provider: form.provider.trim(),
    location: form.location.trim() || null,
    level: form.level || null,
    deadline: form.deadline || null,
    funding: form.funding.trim() || null,
    description: form.description.trim(),
    eligibility: form.eligibility.trim() || null,
    benefits: form.benefits.trim() || null,
    apply_url: form.apply_url.trim() || null,
    status: form.status,
    featured: form.featured
});

const saveScholarship = async () => {
    formError.value = "";

    if (form.title.trim().length < 4) {
        formError.value = "Indique um título com pelo menos 4 caracteres.";
        return;
    }

    if (!form.provider.trim()) {
        formError.value = "Indique a instituição que oferece a bolsa.";
        return;
    }

    if (form.description.trim().length < 20) {
        formError.value = "A descrição deve ter pelo menos 20 caracteres.";
        return;
    }

    saving.value = true;

    try {
        if (editingId.value) {
            await api.put(`/scholarships/admin/${editingId.value}`, buildPayload());
            flash("Bolsa actualizada.");
        } else {
            await api.post("/scholarships/admin", buildPayload());
            flash("Bolsa criada.");
        }

        closeForm();
        await Promise.all([loadScholarships(), loadApplications()]);
    } catch (err) {
        formError.value = err.response?.data?.message || "Não foi possível guardar a bolsa.";
    } finally {
        saving.value = false;
    }
};

const toggleStatus = async (scholarship) => {
    const nextStatus = scholarship.status === "published" ? "draft" : "published";

    try {
        await api.put(`/scholarships/admin/${scholarship.id}`, { status: nextStatus });
        flash(nextStatus === "published" ? "Bolsa publicada no painel dos estudantes." : "Bolsa despublicada.");
        await loadScholarships();
    } catch (err) {
        error.value = err.response?.data?.message || "Não foi possível alterar o estado da bolsa.";
    }
};

const removeScholarship = async (scholarship) => {
    if (!window.confirm(`Remover a bolsa "${scholarship.title}"? As candidaturas associadas também serão removidas.`)) return;

    deletingId.value = scholarship.id;

    try {
        await api.delete(`/scholarships/admin/${scholarship.id}`);
        flash("Bolsa removida.");
        await loadScholarships();
        await loadApplications();
    } catch (err) {
        error.value = err.response?.data?.message || "Não foi possível remover a bolsa.";
    } finally {
        deletingId.value = null;
    }
};

const changeApplicationStatus = async (application) => {
    updatingApplication.value = application.id;

    try {
        await api.put(`/scholarships/admin/applications/${application.id}`, { status: application.status });
        flash("Estado da candidatura actualizado.");
    } catch (err) {
        error.value = err.response?.data?.message || "Não foi possível actualizar a candidatura.";
        await loadApplications();
    } finally {
        updatingApplication.value = null;
    }
};

const confirmAccess = async (access) => {
    if (!window.confirm(`Activar manualmente o acesso de ${access.client?.name || "este aluno"} a ${panelLabel(access.panel)}?`)) return;

    confirmingAccess.value = access.id;

    try {
        await api.post(`/panels/admin/accesses/${access.id}/confirm`);
        flash("Acesso activado manualmente.");
        await loadAccesses();
    } catch (err) {
        error.value = err.response?.data?.message || "Não foi possível activar o acesso.";
    } finally {
        confirmingAccess.value = null;
    }
};

const saveSetting = async (panel) => {
    const draft = settingsDraft[panel.key];

    if (!draft || !Number.isFinite(Number(draft.amount)) || Number(draft.amount) <= 0) {
        error.value = "Defina um preço válido, maior que zero.";
        return;
    }

    savingSetting.value = panel.key;

    try {
        await api.put(`/panels/admin/settings/${panel.key}`, {
            amount: Number(draft.amount),
            subscriber_amount: Number(draft.subscriber_amount || 0),
            active: draft.active
        });
        flash(`Configuração de ${panelLabel(panel.key)} actualizada.`);
        await loadPanels();
    } catch (err) {
        error.value = err.response?.data?.message || "Não foi possível guardar a configuração.";
    } finally {
        savingSetting.value = null;
    }
};

onMounted(loadAll);
</script>

<template>
    <div>
        <div class="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-4">
            <div>
                <h2 class="fw-bold mb-1">Bolsas de Estudo</h2>
                <p class="text-muted mb-0">
                    Publique bolsas, acompanhe candidaturas e controle o acesso pago aos painéis.
                </p>
            </div>

            <button class="btn btn-primary" type="button" @click="openCreate">
                <i class="bi bi-plus-lg me-2"></i>
                Nova bolsa
            </button>
        </div>

        <div v-if="success" class="alert alert-success py-2">{{ success }}</div>
        <div v-if="error" class="alert alert-danger py-2">
            {{ error }}
            <button type="button" class="btn-close float-end" @click="error = ''"></button>
        </div>

        <div v-if="simulated" class="alert alert-warning py-2 small">
            <i class="bi bi-info-circle me-2"></i>
            O M-Pesa real ainda não está ligado: os pagamentos dos painéis são simulados e o acesso é activado após alguns segundos.
            Pode sempre confirmar acessos manualmente no separador <strong>Pagamentos</strong>.
        </div>

        <div class="stats-row">
            <div class="stat-tile">
                <span class="stat-icon blue"><i class="bi bi-award"></i></span>
                <div><strong>{{ publishedCount }}</strong><small>Bolsas publicadas</small></div>
            </div>
            <div class="stat-tile">
                <span class="stat-icon teal"><i class="bi bi-send"></i></span>
                <div><strong>{{ totalApplications }}</strong><small>Candidaturas</small></div>
            </div>
            <div class="stat-tile">
                <span class="stat-icon amber"><i class="bi bi-hourglass-split"></i></span>
                <div><strong>{{ pendingApplications }}</strong><small>Por analisar</small></div>
            </div>
            <div class="stat-tile">
                <span class="stat-icon green"><i class="bi bi-unlock"></i></span>
                <div><strong>{{ activeAccesses }}</strong><small>Acessos activos</small></div>
            </div>
        </div>

        <ul class="nav nav-pills admin-tabs mb-3">
            <li class="nav-item"><button class="nav-link" :class="{ active: activeTab === 'scholarships' }" @click="activeTab = 'scholarships'">Bolsas</button></li>
            <li class="nav-item"><button class="nav-link" :class="{ active: activeTab === 'applications' }" @click="activeTab = 'applications'">Candidaturas <span class="tab-count">{{ totalApplications }}</span></button></li>
            <li class="nav-item"><button class="nav-link" :class="{ active: activeTab === 'payments' }" @click="activeTab = 'payments'">Pagamentos</button></li>
            <li class="nav-item"><button class="nav-link" :class="{ active: activeTab === 'settings' }" @click="activeTab = 'settings'">Preços e acesso</button></li>
        </ul>

        <div v-if="loading" class="card border-0 shadow-sm">
            <div class="card-body text-center py-5"><span class="spinner-border text-primary"></span></div>
        </div>

        <!-- BOLSAS -->
        <div v-else-if="activeTab === 'scholarships'" class="card border-0 shadow-sm">
            <div class="card-header bg-white py-3 d-flex justify-content-between align-items-center">
                <h6 class="mb-0 fw-semibold"><i class="bi bi-award me-2"></i>Bolsas criadas</h6>
                <span class="badge text-bg-primary">{{ scholarships.length }}</span>
            </div>

            <div class="card-body">
                <div v-if="scholarships.length === 0" class="text-center text-muted py-5">
                    <i class="bi bi-inbox d-block mb-2" style="font-size: 2.2rem"></i>
                    Ainda não há bolsas. Crie a primeira com o botão “Nova bolsa”.
                </div>

                <div v-else class="table-responsive">
                    <table class="table table-borderless align-middle mb-0">
                        <thead>
                            <tr class="text-muted small">
                                <th>Bolsa</th>
                                <th>Nível / Local</th>
                                <th>Prazo</th>
                                <th>Candidaturas</th>
                                <th>Estado</th>
                                <th class="text-end">Acções</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-for="item in scholarships" :key="item.id">
                                <td>
                                    <strong class="d-block">{{ item.title }}</strong>
                                    <small class="text-muted">{{ item.provider }}</small>
                                    <span v-if="item.featured" class="badge text-bg-warning ms-1">Destaque</span>
                                </td>
                                <td class="small">
                                    {{ item.level || "—" }}
                                    <small class="d-block text-muted">{{ item.location || "Sem local" }}</small>
                                </td>
                                <td class="small">{{ formatDate(item.deadline) }}</td>
                                <td>
                                    <span class="badge text-bg-light">{{ item.applications || 0 }}</span>
                                    <small v-if="item.pending_applications" class="d-block text-warning">{{ item.pending_applications }} por analisar</small>
                                </td>
                                <td><span class="status-pill" :class="statusClasses[item.status]">{{ statusLabels[item.status] }}</span></td>
                                <td class="text-end">
                                    <button class="btn btn-sm btn-outline-primary me-1" type="button" @click="openEdit(item)">
                                        <i class="bi bi-pencil"></i>
                                    </button>
                                    <button class="btn btn-sm me-1" :class="item.status === 'published' ? 'btn-outline-warning' : 'btn-outline-success'" type="button" @click="toggleStatus(item)">
                                        <i class="bi" :class="item.status === 'published' ? 'bi-eye-slash' : 'bi-send-check'"></i>
                                    </button>
                                    <button class="btn btn-sm btn-outline-danger" type="button" :disabled="deletingId === item.id" @click="removeScholarship(item)">
                                        <span v-if="deletingId === item.id" class="spinner-border spinner-border-sm"></span>
                                        <i v-else class="bi bi-trash"></i>
                                    </button>
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </div>

        <!-- CANDIDATURAS -->
        <div v-else-if="activeTab === 'applications'" class="card border-0 shadow-sm">
            <div class="card-header bg-white py-3 d-flex justify-content-between align-items-center">
                <h6 class="mb-0 fw-semibold"><i class="bi bi-send me-2"></i>Candidaturas recebidas</h6>
                <span class="badge text-bg-primary">{{ totalApplications }}</span>
            </div>

            <div class="card-body">
                <div v-if="applications.length === 0" class="text-center text-muted py-5">
                    <i class="bi bi-inbox d-block mb-2" style="font-size: 2.2rem"></i>
                    Ainda não há candidaturas.
                </div>

                <div v-else class="table-responsive">
                    <table class="table table-borderless align-middle mb-0">
                        <thead>
                            <tr class="text-muted small">
                                <th>Candidato</th>
                                <th>Bolsa</th>
                                <th>Média</th>
                                <th>Data</th>
                                <th style="min-width: 150px">Estado</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-for="application in applications" :key="application.id">
                                <td>
                                    <strong class="d-block">{{ application.client?.name || "—" }}</strong>
                                    <small class="text-muted">{{ application.client?.email }} · {{ application.client?.phone }}</small>
                                </td>
                                <td>
                                    <span class="d-block">{{ application.scholarship?.title || "Bolsa removida" }}</span>
                                    <small class="text-muted">{{ application.scholarship?.provider }}</small>
                                </td>
                                <td class="small">{{ application.average === null ? "—" : `${application.average} / 20` }}</td>
                                <td class="small">{{ formatDate(application.createdAt) }}</td>
                                <td>
                                    <select
                                        v-model="application.status"
                                        class="form-select form-select-sm"
                                        :disabled="updatingApplication === application.id"
                                        @change="changeApplicationStatus(application)"
                                    >
                                        <option v-for="(label, key) in applicationStatusLabels" :key="key" :value="key">{{ label }}</option>
                                    </select>
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </div>

        <!-- PAGAMENTOS -->
        <div v-else-if="activeTab === 'payments'" class="card border-0 shadow-sm">
            <div class="card-header bg-white py-3 d-flex justify-content-between align-items-center">
                <h6 class="mb-0 fw-semibold"><i class="bi bi-phone me-2"></i>Acessos e pagamentos</h6>
                <span class="badge text-bg-primary">{{ accesses.length }}</span>
            </div>

            <div class="card-body">
                <div v-if="accesses.length === 0" class="text-center text-muted py-5">
                    <i class="bi bi-inbox d-block mb-2" style="font-size: 2.2rem"></i>
                    Ainda não há pedidos de acesso.
                </div>

                <div v-else class="table-responsive">
                    <table class="table table-borderless align-middle mb-0">
                        <thead>
                            <tr class="text-muted small">
                                <th>Aluno</th>
                                <th>Painel</th>
                                <th>Valor</th>
                                <th>Telefone</th>
                                <th>Estado</th>
                                <th>Pedido</th>
                                <th class="text-end">Acção</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-for="access in accesses" :key="access.id">
                                <td>
                                    <strong class="d-block">{{ access.client?.name || "—" }}</strong>
                                    <small class="text-muted">{{ access.client?.email }}</small>
                                </td>
                                <td class="small">{{ panelLabel(access.panel) }}</td>
                                <td class="small fw-semibold">{{ formatCurrency(access.amount) }} MT</td>
                                <td class="small">{{ access.payer_phone }}</td>
                                <td>
                                    <span class="status-pill" :class="access.status === 'active' ? 'badge-published' : 'badge-draft'">
                                        {{ access.status === "active" ? "Activo" : "Pendente" }}
                                    </span>
                                    <small v-if="access.simulated" class="d-block text-muted">simulado</small>
                                </td>
                                <td class="small">{{ formatDate(access.requested_at) }}</td>
                                <td class="text-end">
                                    <button
                                        v-if="access.status !== 'active'"
                                        class="btn btn-sm btn-outline-success"
                                        type="button"
                                        :disabled="confirmingAccess === access.id"
                                        @click="confirmAccess(access)"
                                    >
                                        <span v-if="confirmingAccess === access.id" class="spinner-border spinner-border-sm"></span>
                                        <span v-else><i class="bi bi-check2 me-1"></i>Activar</span>
                                    </button>
                                    <span v-else class="text-success small"><i class="bi bi-check-circle-fill me-1"></i>Liberado</span>
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </div>

        <!-- PREÇOS -->
        <div v-else class="row g-3">
            <div v-for="panel in panels" :key="panel.key" class="col-lg-6">
                <div class="card border-0 shadow-sm h-100">
                    <div class="card-body p-4">
                        <div class="d-flex align-items-center gap-2 mb-3">
                            <span class="panel-icon"><i class="bi" :class="panel.key === 'cv' ? 'bi-file-earmark-person' : 'bi-award'"></i></span>
                            <div>
                                <h6 class="mb-0 fw-bold">{{ panel.title }}</h6>
                                <small class="text-muted">Acesso único e vitalício</small>
                            </div>
                        </div>

                        <div class="mb-3">
                            <label class="form-label small fw-semibold">Preço do acesso (MZN)</label>
                            <div class="input-group">
                                <input v-model.number="settingsDraft[panel.key].amount" class="form-control" type="number" min="0" step="10">
                                <span class="input-group-text">MT</span>
                            </div>
                        </div>

                        <div v-if="panel.key === 'scholarships'" class="mb-3">
                            <label class="form-label small fw-semibold">Preço para subscritores (MZN)</label>
                            <div class="input-group">
                                <input v-model.number="settingsDraft[panel.key].subscriber_amount" class="form-control" type="number" min="0" step="10">
                                <span class="input-group-text">MT</span>
                            </div>
                            <small class="text-muted">Aplicado a quem já tem a subscrição mensal ativa. Use 0 para desactivar o desconto.</small>
                        </div>

                        <div class="form-check form-switch mb-3">
                            <input :id="`panel-active-${panel.key}`" v-model="settingsDraft[panel.key].active" class="form-check-input" type="checkbox">
                            <label class="form-check-label small" :for="`panel-active-${panel.key}`">Painel disponível para novos acessos</label>
                        </div>

                        <button class="btn btn-primary btn-sm" type="button" :disabled="savingSetting === panel.key" @click="saveSetting(panel)">
                            <span v-if="savingSetting === panel.key" class="spinner-border spinner-border-sm me-2"></span>
                            <i v-else class="bi bi-check2 me-1"></i>
                            Guardar configuração
                        </button>
                    </div>
                </div>
            </div>

            <div class="col-12">
                <div class="alert alert-light border small mb-0">
                    <strong>Como funciona o pagamento:</strong>
                    quando a API M-Pesa real estiver ligada, defina <code>PANEL_PAYMENTS_SIMULATED=false</code>.
                    Nesse modo o acesso nunca é activado automaticamente: fica pendente até confirmação do gateway
                    ou activação manual nesta página.
                </div>
            </div>
        </div>

        <!-- MODAL FORM -->
        <Teleport to="body">
            <div v-if="showForm" class="admin-modal-backdrop" @click.self="closeForm">
                <div class="admin-modal" role="dialog" aria-modal="true">
                    <div class="admin-modal-head">
                        <div>
                            <small>{{ editingId ? "EDITAR BOLSA" : "NOVA BOLSA" }}</small>
                            <h3>{{ editingId ? form.title || "Bolsa" : "Publicar bolsa de estudo" }}</h3>
                        </div>
                        <button type="button" class="btn-close" @click="closeForm"></button>
                    </div>

                    <div v-if="formError" class="alert alert-danger py-2 small">{{ formError }}</div>

                    <form @submit.prevent="saveScholarship">
                        <div class="row g-3">
                            <div class="col-12">
                                <label class="form-label small fw-semibold">Título *</label>
                                <input v-model="form.title" class="form-control" type="text" placeholder="Ex.: Bolsa de Excelência Académica 2027">
                            </div>
                            <div class="col-md-6">
                                <label class="form-label small fw-semibold">Instituição / financiador *</label>
                                <input v-model="form.provider" class="form-control" type="text" placeholder="Ex.: Fundação Educar">
                            </div>
                            <div class="col-md-6">
                                <label class="form-label small fw-semibold">Localização</label>
                                <input v-model="form.location" class="form-control" type="text" placeholder="Ex.: Maputo">
                            </div>
                            <div class="col-md-4">
                                <label class="form-label small fw-semibold">Nível</label>
                                <select v-model="form.level" class="form-select">
                                    <option value="">Todos / não definido</option>
                                    <option v-for="level in levelOptions" :key="level" :value="level">{{ level }}</option>
                                </select>
                            </div>
                            <div class="col-md-4">
                                <label class="form-label small fw-semibold">Data limite</label>
                                <input v-model="form.deadline" class="form-control" type="date">
                            </div>
                            <div class="col-md-4">
                                <label class="form-label small fw-semibold">Financiamento</label>
                                <input v-model="form.funding" class="form-control" type="text" placeholder="Propinas + alojamento">
                            </div>
                            <div class="col-12">
                                <label class="form-label small fw-semibold">Descrição *</label>
                                <textarea v-model="form.description" class="form-control" rows="3" placeholder="Apresente a bolsa e os seus objectivos."></textarea>
                            </div>
                            <div class="col-md-6">
                                <label class="form-label small fw-semibold">Requisitos de elegibilidade</label>
                                <textarea v-model="form.eligibility" class="form-control" rows="3" placeholder="Quem pode candidatar-se?"></textarea>
                            </div>
                            <div class="col-md-6">
                                <label class="form-label small fw-semibold">O que a bolsa cobre</label>
                                <textarea v-model="form.benefits" class="form-control" rows="3" placeholder="Propinas, material, transporte..."></textarea>
                            </div>
                            <div class="col-md-6">
                                <label class="form-label small fw-semibold">Link oficial <span class="text-muted">(opcional)</span></label>
                                <input v-model="form.apply_url" class="form-control" type="url" placeholder="https://...">
                            </div>
                            <div class="col-md-6">
                                <label class="form-label small fw-semibold">Estado</label>
                                <select v-model="form.status" class="form-select">
                                    <option value="draft">Rascunho (não visível)</option>
                                    <option value="published">Publicada</option>
                                    <option value="closed">Fechada</option>
                                </select>
                            </div>
                            <div class="col-12">
                                <div class="form-check form-switch">
                                    <input id="featured" v-model="form.featured" class="form-check-input" type="checkbox">
                                    <label class="form-check-label small" for="featured">Destacar no topo das bolsas</label>
                                </div>
                            </div>
                        </div>

                        <div class="admin-modal-actions">
                            <button class="btn btn-outline-secondary" type="button" @click="closeForm">Cancelar</button>
                            <button class="btn btn-primary" type="submit" :disabled="saving">
                                <span v-if="saving" class="spinner-border spinner-border-sm me-2"></span>
                                {{ editingId ? "Guardar alterações" : "Criar bolsa" }}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </Teleport>
    </div>
</template>

<style scoped>
.admin-tabs .nav-link {
    color: #5b7285;
    font-size: 0.8rem;
    font-weight: 650;
    border-radius: 9px;
}

.admin-tabs .nav-link.active {
    color: #fff;
    background: #2d607e;
}

.tab-count {
    display: inline-block;
    margin-left: 4px;
    padding: 0 6px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.22);
    font-size: 0.66rem;
}

.stats-row {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 12px;
    margin-bottom: 18px;
}

.stat-tile {
    display: flex;
    align-items: center;
    gap: 11px;
    padding: 14px 16px;
    border-radius: 12px;
    background: #fff;
    box-shadow: 0 2px 10px rgba(23, 54, 83, 0.05);
}

.stat-icon {
    display: grid;
    width: 40px;
    height: 40px;
    place-items: center;
    border-radius: 10px;
    font-size: 1rem;
}

.stat-icon.blue { color: #2d607e; background: #eaf4f8; }
.stat-icon.teal { color: #319c8e; background: #e8f7f4; }
.stat-icon.amber { color: #b26a00; background: #fff3d9; }
.stat-icon.green { color: #198754; background: #e5f8ee; }

.stat-tile strong,
.stat-tile small {
    display: block;
}

.stat-tile strong {
    font-size: 1.2rem;
    font-weight: 800;
    line-height: 1.1;
}

.stat-tile small {
    color: #6c8294;
    font-size: 0.68rem;
}

.status-pill {
    display: inline-block;
    padding: 4px 9px;
    border-radius: 999px;
    font-size: 0.66rem;
    font-weight: 750;
    white-space: nowrap;
}

.badge-draft { color: #5b7285; background: #edf2f6; }
.badge-published { color: #146c43; background: #e5f8ee; }
.badge-closed { color: #b42318; background: #fdecea; }

.panel-icon {
    display: grid;
    width: 42px;
    height: 42px;
    place-items: center;
    border-radius: 11px;
    color: #2d607e;
    background: #eaf4f8;
    font-size: 1.1rem;
}

.admin-modal-backdrop {
    position: fixed;
    inset: 0;
    z-index: 2200;
    display: flex;
    align-items: flex-start;
    justify-content: center;
    padding: 24px;
    background: rgba(7, 24, 40, 0.55);
    backdrop-filter: blur(4px);
    overflow-y: auto;
}

.admin-modal {
    width: 100%;
    max-width: 760px;
    padding: 24px;
    border-radius: 16px;
    background: #fff;
    box-shadow: 0 28px 70px rgba(7, 24, 40, 0.3);
}

.admin-modal-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 18px;
}

.admin-modal-head small {
    color: #319c8e;
    font-size: 0.62rem;
    font-weight: 800;
    letter-spacing: 1.2px;
}

.admin-modal-head h3 {
    margin: 2px 0 0;
    font-size: 1.15rem;
    font-weight: 800;
}

.admin-modal-actions {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
    margin-top: 20px;
    padding-top: 16px;
    border-top: 1px solid #eef3f7;
}

@media (max-width: 992px) {
    .stats-row {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
}

@media (max-width: 575px) {
    .stats-row {
        grid-template-columns: 1fr;
    }
}
</style>
