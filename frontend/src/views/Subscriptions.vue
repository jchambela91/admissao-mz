<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from "vue";
import { Modal } from "bootstrap";
import api from "../services/api.js";

const data = ref({ plan: null, plans: [], clients: [], payments: [], payment_providers: {} });
const loading = ref(false);
const savingPlan = ref(false);
const error = ref("");
const success = ref("");
const filter = ref("all");
const planDrafts = reactive({});
const editingPlan = ref("");
const paymentModalElement = ref(null);
let paymentModal = null;

const manualPayment = reactive({
    client_id: "",
    plan_code: "monthly",
    provider: "mpesa",
    payer_phone: "",
    proof_reference: "",
    activate: true
});
const sendingManualPayment = ref(false);
const manualPaymentError = ref("");
const manualPaymentMessage = ref("");

const panelAccesses = ref([]);
const loadingAccesses = ref(false);
const reviewingAccess = ref(null);

// =====================================================
// PEDIDOS DE DOWNLOAD (185 MT por grupo / 35 MT mistura)
// O aluno pede dentro do painel; aqui valida-se e o grupo
// abre até ao fim da subscrição dele.
// =====================================================

const downloadUnlocks = ref([]);
const reviewingUnlock = ref(null);

const pendingUnlocks = computed(() => downloadUnlocks.value.filter((item) => item.status === "pending"));

const unlockScopeLabel = (scope) =>
    scope === "frequent_questions" ? "Miscelâneas (35 MT)" : "Exames resolvidos (185 MT)";

const decideUnlock = async (unlock, decision) => {
    if (decision === "approve" && !window.confirm(`Desbloquear "${unlock.group_label}" para ${unlock.client?.name || "aluno"}?`)) {
        return;
    }

    reviewingUnlock.value = unlock.id;
    error.value = "";
    success.value = "";

    try {
        const response = await api.post(`/download-unlocks/${unlock.id}/decide`, { decision });
        success.value = response.data?.message || "Pedido actualizado.";
        await load();
    } catch (err) {
        error.value = err.response?.data?.message || "Não foi possível decidir o pedido.";
    } finally {
        reviewingUnlock.value = null;
    }
};

const load = async () => {
    loading.value = true;
    error.value = "";
    try {
        const [subscriptionResponse, accessResponse, unlockResponse] = await Promise.all([
            api.get("/subscriptions/admin"),
            api.get("/panels/admin/accesses").catch(() => ({ data: { accesses: [] } })),
            api.get("/download-unlocks").catch(() => ({ data: { unlocks: [] } }))
        ]);

        data.value = subscriptionResponse.data;
        panelAccesses.value = accessResponse.data.accesses || [];
        downloadUnlocks.value = unlockResponse.data.unlocks || [];

        for (const plan of data.value.plans || []) {
            planDrafts[plan.code] = {
                amount: Number(plan.amount),
                duration_days: Number(plan.duration_days)
            };
        }
    } catch (err) {
        error.value = err.response?.data?.message || "Não foi possível carregar subscrições.";
    } finally {
        loading.value = false;
    }
};

// =====================================================
// ESTADOS / ETIQUETAS
// =====================================================

const statusLabels = {
    active: "Activo",
    expiring_soon: "A vencer",
    expired_grace: "Vencida · tolerância",
    expired: "Vencida",
    never_subscribed: "Sem subscrição"
};

const statusClass = (status) => ({
    active: "subscription-active",
    expiring_soon: "subscription-soon",
    expired_grace: "subscription-expired",
    expired: "subscription-expired",
    never_subscribed: "subscription-none"
}[status] || "subscription-none");

const paymentStatusClass = (status) => ({
    paid: "text-bg-success",
    failed: "text-bg-danger",
    pending: "text-bg-warning",
    processing: "text-bg-warning",
    cancelled: "text-bg-light border text-dark"
}[status] || "text-bg-secondary");

const planLabel = (code) => (code === "fortnightly" ? "Quinzenal · 15 dias" : "Mensal · 30 dias");

const filteredClients = computed(() => filter.value === "all"
    ? data.value.clients
    : data.value.clients.filter((client) => client.subscription_status === filter.value));

const counts = computed(() => data.value.clients.reduce((result, client) => {
    result[client.subscription_status] = (result[client.subscription_status] || 0) + 1;
    return result;
}, {}));

const expiredCount = computed(() => (counts.value.expired || 0) + (counts.value.expired_grace || 0));

const selectedClient = computed(() => data.value.clients.find(
    (client) => String(client.id) === String(manualPayment.client_id)
));

const planByCode = computed(() => Object.fromEntries(
    (data.value.plans || []).map((plan) => [plan.code, plan])
));

const pendingPayments = computed(() => (data.value.payments || [])
    .filter((payment) => payment.status === "pending"));

const pendingAccesses = computed(() => panelAccesses.value
    .filter((access) => access.status === "pending"));

const panelLabels = {
    scholarships: "Bolsas de estudo",
    cv: "Criação de CV",
    solved_exams: "Exames resolvidos"
};

const normalizePhone = (value) => {
    const digits = String(value || "").replace(/\D/g, "");
    return digits.startsWith("258") ? digits.slice(3) : digits.startsWith("0") ? digits.slice(1) : digits;
};

const onClientChange = () => {
    const client = selectedClient.value;
    manualPayment.payer_phone = client ? normalizePhone(client.phone) : "";
};

// =====================================================
// PLANOS
// =====================================================

const savePlan = async (plan) => {
    savingPlan.value = true;
    error.value = "";
    success.value = "";
    try {
        const draft = planDrafts[plan.code] || {};
        const response = await api.put("/subscriptions/admin/plan", {
            code: plan.code,
            amount: Number(draft.amount),
            duration_days: Number(draft.duration_days)
        });
        success.value = `Plano ${planLabel(plan.code)} actualizado.`;
        editingPlan.value = "";
        await load();
        void response;
    } catch (err) {
        error.value = err.response?.data?.message || "Não foi possível guardar o preço.";
    } finally {
        savingPlan.value = false;
    }
};

// =====================================================
// SUBSCRIÇÃO MANUAL (admin)
//
// O admin escolhe o aluno, o plano e o método (M-Pesa/e-Mola).
// A referência SUB-M/SUB-Q é gerada no servidor e aplicada ao
// validar — não há chamada a nenhuma API de pagamento.
// =====================================================

const openManualPayment = () => {
    manualPayment.client_id = "";
    manualPayment.plan_code = "monthly";
    manualPayment.provider = "mpesa";
    manualPayment.payer_phone = "";
    manualPayment.proof_reference = "";
    manualPayment.activate = true;
    manualPaymentError.value = "";
    manualPaymentMessage.value = "";
    paymentModal?.show();
};

const sendManualPayment = async () => {
    sendingManualPayment.value = true;
    manualPaymentError.value = "";
    manualPaymentMessage.value = "";
    success.value = "";
    try {
        const response = await api.post("/subscriptions/admin/payments/manual", {
            client_id: Number(manualPayment.client_id),
            plan_code: manualPayment.plan_code,
            provider: manualPayment.provider,
            payer_phone: manualPayment.payer_phone,
            proof_reference: manualPayment.proof_reference,
            activate: manualPayment.activate
        });
        manualPaymentMessage.value = response.data.message;
        success.value = response.data.message;
        await load();
    } catch (err) {
        manualPaymentError.value = err.response?.data?.message || "Não foi possível registar o pagamento.";
    } finally {
        sendingManualPayment.value = false;
    }
};

const validatePayment = async (payment, decision) => {
    const label = decision === "approve" ? "aprovar" : "rejeitar";
    if (!window.confirm(`Confirma ${label} o pagamento ${payment.external_reference} de ${payment.client?.name || "aluno"}?`)) {
        return;
    }

    error.value = "";
    success.value = "";
    try {
        const response = await api.post(`/subscriptions/admin/payments/${payment.id}/validate`, { decision });
        success.value = response.data.message;
        await load();
    } catch (err) {
        error.value = err.response?.data?.message || "Não foi possível validar o pagamento.";
    }
};

const confirmPanelAccess = async (access) => {
    if (!window.confirm(`Activar o painel "${panelLabels[access.panel] || access.panel}" para ${access.client?.name || "aluno"}?`)) {
        return;
    }

    reviewingAccess.value = access.id;
    error.value = "";
    success.value = "";
    try {
        await api.post(`/panels/admin/accesses/${access.id}/confirm`);
        success.value = `Acesso ao painel ${panelLabels[access.panel] || access.panel} activado.`;
        await load();
    } catch (err) {
        error.value = err.response?.data?.message || "Não foi possível activar o acesso.";
    } finally {
        reviewingAccess.value = null;
    }
};

const formatDate = (value) => value
    ? new Date(value).toLocaleDateString("pt-MZ", { day: "2-digit", month: "short", year: "numeric" })
    : "—";

const formatDateTime = (value) => value
    ? new Date(value).toLocaleString("pt-MZ", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })
    : "—";

const formatMoney = (value) => `${Number(value || 0).toLocaleString("pt-MZ", { minimumFractionDigits: 2 })} MT`;

onMounted(() => {
    paymentModal = new Modal(paymentModalElement.value);
    load();
});
onBeforeUnmount(() => paymentModal?.dispose());
</script>

<template>
    <main class="subscriptions-page">
        <header class="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-4">
            <div>
                <span class="text-primary fw-bold small text-uppercase">Gestão financeira</span>
                <h1 class="h2 fw-bold mb-1">Subscrições e pagamentos</h1>
                <p class="text-muted mb-0">Validação manual de M-Pesa/e-Mola, referências e acessos aos painéis.</p>
            </div>
            <div class="d-flex gap-2">
                <button class="btn btn-sm btn-primary" @click="openManualPayment">
                    <i class="bi bi-phone me-1"></i>Subscrição manual
                </button>
                <button class="btn btn-sm btn-outline-primary" :disabled="loading" @click="load">
                    <i class="bi bi-arrow-clockwise me-2"></i>Actualizar
                </button>
            </div>
        </header>

        <div v-if="error" class="alert alert-danger">{{ error }}</div>
        <div v-if="success" class="alert alert-success">{{ success }}</div>

        <section class="row g-3 mb-4">
            <div v-for="card in [
                { label: 'Activos', value: counts.active || 0, tone: 'green', icon: 'bi-check-circle' },
                { label: 'A vencer', value: counts.expiring_soon || 0, tone: 'yellow', icon: 'bi-hourglass-split' },
                { label: 'Subscrições vencidas', value: expiredCount, tone: 'red', icon: 'bi-calendar-x' },
                { label: 'Pedidos por validar', value: pendingPayments.length, tone: 'blue', icon: 'bi-inbox' }
            ]" :key="card.label" class="col-6 col-xl-3">
                <article class="subscription-stat" :class="`tone-${card.tone}`">
                    <i :class="`bi ${card.icon}`"></i>
                    <div><span>{{ card.label }}</span><strong>{{ card.value }}</strong></div>
                </article>
            </div>
        </section>

        <!-- =====================================================
             APROVAÇÕES PENDENTES
        ====================================================== -->
        <section class="card border-0 shadow-sm mb-4">
            <div class="card-header bg-white border-0 pt-4 px-4">
                <h2 class="h5 fw-bold mb-1">Aprovações pendentes</h2>
                <p class="text-muted small mb-0">
                    Cada referência identifica o plano. Aprovar aplica exactamente os dias do plano (mensal 30 · quinzenal 15).
                </p>
            </div>

            <div class="table-responsive">
                <table class="table align-middle mb-0 subscription-data-table">
                    <thead>
                        <tr>
                            <th class="ps-4">Referência</th>
                            <th>Aluno</th>
                            <th>Plano</th>
                            <th>Método</th>
                            <th>Valor</th>
                            <th>Comprovativo</th>
                            <th>Pedido</th>
                            <th class="text-end pe-4">Acções</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-if="loading"><td colspan="8" class="text-center py-4">A carregar...</td></tr>
                        <tr v-else-if="pendingPayments.length === 0"><td colspan="8" class="text-center text-muted py-4">Sem pedidos de subscrição por validar.</td></tr>
                        <tr v-for="payment in pendingPayments" :key="payment.id">
                            <td class="ps-4"><code class="reference-code">{{ payment.external_reference }}</code></td>
                            <td><strong>{{ payment.client?.name || "—" }}</strong><small class="d-block text-muted">{{ payment.payer_phone }}</small></td>
                            <td>{{ planLabel(payment.plan?.code || (payment.plan_id === planByCode.fortnightly?.id ? 'fortnightly' : 'monthly')) }}</td>
                            <td>{{ payment.provider === "emola" ? "e-Mola" : "M-Pesa" }}</td>
                            <td class="fw-bold">{{ formatMoney(payment.amount) }}</td>
                            <td>{{ payment.proof_reference || "—" }}</td>
                            <td>{{ formatDateTime(payment.createdAt) }}</td>
                            <td class="text-end pe-4">
                                <div class="btn-group btn-group-sm">
                                    <button class="btn btn-success" @click="validatePayment(payment, 'approve')">
                                        <i class="bi bi-check2 me-1"></i>Aprovar
                                    </button>
                                    <button class="btn btn-outline-danger" @click="validatePayment(payment, 'reject')">
                                        <i class="bi bi-x-lg me-1"></i>Rejeitar
                                    </button>
                                </div>
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>

            <div class="card-header bg-white border-top px-4 py-3">
                <h3 class="h6 fw-bold mb-1">Painéis por desbloquear</h3>
                <p class="text-muted small mb-0">Pagamentos e-Mola de exames resolvidos aguardam confirmação manual.</p>
            </div>

            <div class="table-responsive">
                <table class="table align-middle mb-0 subscription-data-table">
                    <thead>
                        <tr>
                            <th class="ps-4">Referência</th>
                            <th>Aluno</th>
                            <th>Painel</th>
                            <th>Método</th>
                            <th>Valor</th>
                            <th>Comprovativo</th>
                            <th class="text-end pe-4">Acção</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-if="pendingAccesses.length === 0"><td colspan="7" class="text-center text-muted py-4">Sem painéis pendentes.</td></tr>
                        <tr v-for="access in pendingAccesses" :key="access.id">
                            <td class="ps-4"><code class="reference-code">{{ access.reference }}</code></td>
                            <td><strong>{{ access.client?.name || "—" }}</strong><small class="d-block text-muted">{{ access.client?.phone }}</small></td>
                            <td>{{ panelLabels[access.panel] || access.panel }}</td>
                            <td>{{ access.provider === "emola" ? "e-Mola" : "M-Pesa" }}{{ access.simulated ? " (teste)" : "" }}</td>
                            <td class="fw-bold">{{ formatMoney(access.amount) }}</td>
                            <td>{{ access.proof_reference || "—" }}</td>
                            <td class="text-end pe-4">
                                <button class="btn btn-sm btn-success" :disabled="reviewingAccess === access.id" @click="confirmPanelAccess(access)">
                                    <span v-if="reviewingAccess === access.id" class="spinner-border spinner-border-sm me-1"></span>
                                    <i v-else class="bi bi-unlock me-1"></i>Activar
                                </button>
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>

            <div class="card-header bg-white border-top px-4 py-3">
                <h3 class="h6 fw-bold mb-1">Pedidos de download por grupo</h3>
                <p class="text-muted small mb-0">
                    185 MT por grupo de exames resolvidos e 35 MT por miscelâneas. Ao validar, o grupo
                    abre para o aluno até ao fim da subscrição dele.
                </p>
            </div>

            <div class="table-responsive">
                <table class="table align-middle mb-0 subscription-data-table">
                    <thead>
                        <tr>
                            <th class="ps-4">Referência</th>
                            <th>Aluno</th>
                            <th>Grupo</th>
                            <th>Tipo</th>
                            <th>Valor</th>
                            <th>Validade da subscrição</th>
                            <th class="text-end pe-4">Acção</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-if="pendingUnlocks.length === 0">
                            <td colspan="7" class="text-center text-muted py-4">Sem pedidos de download pendentes.</td>
                        </tr>
                        <tr v-for="unlock in pendingUnlocks" :key="unlock.id">
                            <td class="ps-4"><code class="reference-code">{{ unlock.reference }}</code></td>
                            <td>
                                <strong>{{ unlock.client?.name || "—" }}</strong>
                                <small class="d-block text-muted">{{ unlock.client?.phone }}</small>
                            </td>
                            <td>{{ unlock.group_label }}</td>
                            <td>{{ unlockScopeLabel(unlock.scope) }}</td>
                            <td class="fw-bold">{{ formatMoney(unlock.amount) }}</td>
                            <td>
                                <span v-if="unlock.client?.subscription_expires_at">
                                    {{ new Date(unlock.client.subscription_expires_at).toLocaleDateString("pt-MZ") }}
                                </span>
                                <span v-else class="text-danger">Sem subscrição activa</span>
                            </td>
                            <td class="text-end pe-4">
                                <div class="d-inline-flex gap-2">
                                    <button
                                        class="btn btn-sm btn-success"
                                        :disabled="reviewingUnlock === unlock.id"
                                        @click="decideUnlock(unlock, 'approve')"
                                    >
                                        <span v-if="reviewingUnlock === unlock.id" class="spinner-border spinner-border-sm me-1"></span>
                                        <i v-else class="bi bi-unlock me-1"></i>Validar
                                    </button>
                                    <button
                                        class="btn btn-sm btn-outline-danger"
                                        :disabled="reviewingUnlock === unlock.id"
                                        @click="decideUnlock(unlock, 'reject')"
                                    >Recusar</button>
                                </div>
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </section>

        <!-- =====================================================
             PREÇOS
        ====================================================== -->
        <section class="card border-0 shadow-sm mb-4">
            <div class="card-body">
                <h2 class="h5 fw-bold mb-1">Planos de subscrição</h2>
                <p class="text-muted small mb-3">O novo valor aplica-se aos próximos pedidos. As referências já geradas mantêm o valor com que foram criadas.</p>

                <div class="table-responsive">
                    <table class="table table-sm table-bordered align-middle mb-0 subscription-plan-table">
                        <thead class="table-light">
                            <tr><th>Plano</th><th>Valor (MZN)</th><th>Duração (dias)</th><th class="text-end">Acção</th></tr>
                        </thead>
                        <tbody>
                            <tr v-for="plan in data.plans" :key="plan.id">
                                <td class="fw-semibold">{{ plan.name }}<small class="d-block text-muted">{{ planLabel(plan.code) }}</small></td>
                                <td>
                                    <input v-if="editingPlan === plan.code" v-model.number="planDrafts[plan.code].amount" class="form-control form-control-sm" type="number" min="1" step="0.01">
                                    <span v-else class="fw-bold">{{ formatMoney(plan.amount) }}</span>
                                </td>
                                <td>
                                    <input v-if="editingPlan === plan.code" v-model.number="planDrafts[plan.code].duration_days" class="form-control form-control-sm" type="number" min="1" max="366">
                                    <span v-else>{{ plan.duration_days }} dias</span>
                                </td>
                                <td class="text-end">
                                    <template v-if="editingPlan === plan.code">
                                        <button class="btn btn-sm btn-primary me-1" :disabled="savingPlan" @click="savePlan(plan)">Guardar</button>
                                        <button class="btn btn-sm btn-light" @click="editingPlan = ''">Cancelar</button>
                                    </template>
                                    <button v-else class="btn btn-sm btn-outline-primary" @click="editingPlan = plan.code">Actualizar</button>
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </section>

        <!-- =====================================================
             ALUNOS
        ====================================================== -->
        <section class="card border-0 shadow-sm mb-4">
            <div class="card-header bg-white border-0 pt-4 px-4 d-flex flex-wrap align-items-center justify-content-between gap-2">
                <div><h2 class="h5 fw-bold mb-1">Alunos</h2><p class="text-muted small mb-0">{{ filteredClients.length }} registo(s)</p></div>
                <select v-model="filter" class="form-select w-auto">
                    <option value="all">Todos</option>
                    <option value="active">Activos</option>
                    <option value="expiring_soon">A vencer</option>
                    <option value="expired_grace">Vencidas · em tolerância</option>
                    <option value="expired">Vencidas</option>
                    <option value="never_subscribed">Sem subscrição</option>
                </select>
            </div>
            <div class="table-responsive">
                <table class="table align-middle mb-0 subscription-data-table">
                    <thead><tr><th class="ps-4">Aluno</th><th>Contacto</th><th>Estado</th><th>Vencimento</th><th>Tentativas após vencimento</th></tr></thead>
                    <tbody>
                        <tr v-if="loading"><td colspan="5" class="text-center py-5">A carregar...</td></tr>
                        <tr v-else-if="filteredClients.length === 0"><td colspan="5" class="text-center text-muted py-5">Nenhum aluno nesta categoria.</td></tr>
                        <tr v-for="client in filteredClients" :key="client.id" :class="{ 'row-expired': ['expired', 'expired_grace'].includes(client.subscription_status), 'row-active': client.subscription_status === 'active', 'row-soon': client.subscription_status === 'expiring_soon' }">
                            <td class="ps-4"><strong>{{ client.name }}</strong><small class="d-block text-muted">{{ client.email || 'Sem email' }}</small></td>
                            <td>{{ client.phone }}</td>
                            <td><span class="subscription-badge" :class="statusClass(client.subscription_status)">{{ statusLabels[client.subscription_status] }}</span></td>
                            <td>{{ formatDate(client.subscription_expires_at) }}<small v-if="client.days_left !== null" class="d-block text-muted">{{ client.days_left }} dia(s)</small></td>
                            <td>{{ client.attempts_after_expiry || 0 }}</td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </section>

        <!-- =====================================================
             PAGAMENTOS
        ====================================================== -->
        <section class="card border-0 shadow-sm">
            <div class="card-header bg-white border-0 pt-4 px-4">
                <h2 class="h5 fw-bold mb-1">Pagamentos recentes</h2>
                <p class="text-muted small mb-0">Até 100 movimentos. A referência indica o tipo: SUB-M (mensal), SUB-Q (quinzenal), PNL-EX (exames resolvidos).</p>
            </div>
            <div class="table-responsive">
                <table class="table align-middle mb-0 subscription-data-table">
                    <thead><tr><th class="ps-4">Aluno</th><th>Método</th><th>Referência</th><th>Comprovativo</th><th>Valor</th><th>Estado</th><th>Data</th></tr></thead>
                    <tbody>
                        <tr v-if="!data.payments.length"><td colspan="7" class="text-center text-muted py-4">Ainda não há pagamentos registados.</td></tr>
                        <tr v-for="payment in data.payments" :key="payment.id">
                            <td class="ps-4">{{ payment.client?.name }}</td>
                            <td>{{ payment.provider === 'mpesa' ? 'M-Pesa' : 'e-Mola' }}</td>
                            <td><code class="reference-code">{{ payment.external_reference }}</code></td>
                            <td>{{ payment.proof_reference || '—' }}</td>
                            <td>{{ formatMoney(payment.amount) }}</td>
                            <td><span class="badge" :class="paymentStatusClass(payment.status)">{{ payment.status }}</span></td>
                            <td>{{ formatDate(payment.createdAt) }}</td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </section>

        <!-- =====================================================
             MODAL — SUBSCRIÇÃO MANUAL
        ====================================================== -->
        <div ref="paymentModalElement" class="modal fade" tabindex="-1" aria-labelledby="manualPaymentTitle" aria-hidden="true">
            <div class="modal-dialog modal-dialog-centered">
                <form class="modal-content border-0 shadow" @submit.prevent="sendManualPayment">
                    <div class="modal-header">
                        <div>
                            <h2 id="manualPaymentTitle" class="modal-title h5 fw-bold">Subscrição manual</h2>
                            <p class="text-muted small mb-0">Registe um pagamento recebido e valide-o de imediato.</p>
                        </div>
                        <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Fechar"></button>
                    </div>
                    <div class="modal-body">
                        <div v-if="manualPaymentError" class="alert alert-danger py-2">{{ manualPaymentError }}</div>
                        <div v-if="manualPaymentMessage" class="alert alert-success py-2">{{ manualPaymentMessage }}</div>

                        <label class="form-label small fw-semibold" for="manual-payment-client">Aluno</label>
                        <select id="manual-payment-client" v-model="manualPayment.client_id" class="form-select form-select-sm mb-3" required @change="onClientChange">
                            <option value="" disabled>Seleccione um aluno</option>
                            <option v-for="client in data.clients" :key="client.id" :value="String(client.id)">{{ client.name }} · {{ client.phone }}</option>
                        </select>

                        <label class="form-label small fw-semibold" for="manual-payment-plan">Plano</label>
                        <select id="manual-payment-plan" v-model="manualPayment.plan_code" class="form-select form-select-sm mb-3" required>
                            <option v-for="plan in data.plans" :key="plan.id" :value="plan.code">
                                {{ planLabel(plan.code) }} · {{ formatMoney(plan.amount) }}
                            </option>
                        </select>

                        <label class="form-label small fw-semibold" for="manual-payment-provider">Método de pagamento</label>
                        <select id="manual-payment-provider" v-model="manualPayment.provider" class="form-select form-select-sm mb-3" required>
                            <option value="mpesa">M-Pesa</option>
                            <option value="emola">e-Mola</option>
                        </select>

                        <label class="form-label small fw-semibold" for="manual-payment-phone">Número da carteira</label>
                        <div class="input-group input-group-sm mb-3">
                            <span class="input-group-text">+258</span>
                            <input id="manual-payment-phone" v-model="manualPayment.payer_phone" class="form-control" type="tel" inputmode="numeric" maxlength="16" placeholder="84 123 4567" required>
                        </div>

                        <label class="form-label small fw-semibold" for="manual-payment-proof">Código do comprovativo</label>
                        <input id="manual-payment-proof" v-model="manualPayment.proof_reference" class="form-control form-control-sm mb-3" type="text" maxlength="150" placeholder="Ex.: 8A1B2C3D4E">

                        <div class="form-check">
                            <input id="manual-payment-activate" v-model="manualPayment.activate" class="form-check-input" type="checkbox">
                            <label class="form-check-label small" for="manual-payment-activate">
                                Validar imediatamente e activar a subscrição
                            </label>
                        </div>

                        <div class="payment-provider-note mt-3">
                            <i class="bi bi-shield-lock me-1"></i>
                            Não é usada nenhuma API de pagamento. A referência gerada identifica o plano e é a base da validação.
                        </div>
                    </div>
                    <div class="modal-footer">
                        <button type="button" class="btn btn-sm btn-light" data-bs-dismiss="modal">Fechar</button>
                        <button type="submit" class="btn btn-sm btn-primary" :disabled="sendingManualPayment || !selectedClient">
                            <span v-if="sendingManualPayment" class="spinner-border spinner-border-sm me-1"></span>
                            {{ sendingManualPayment ? "A validar..." : manualPayment.activate ? "Registar e activar" : "Registar pedido" }}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    </main>
</template>

<style scoped>
.subscriptions-page { color: #172b4d; }
.subscription-stat { min-height: 104px; display: flex; align-items: center; gap: 15px; padding: 18px; border: 1px solid #e7edf5; border-radius: 16px; background: white; box-shadow: 0 5px 18px #172b4d0b; }
.subscription-stat > i { width: 44px; height: 44px; display: grid; place-items: center; border-radius: 13px; font-size: 1.25rem; }
.subscription-stat span { display: block; color: #667085; font-size: .76rem; }
.subscription-stat strong { font-size: 1.5rem; }
.tone-green > i, .subscription-active { color: #087443; background: #e5f7ee; }
.tone-yellow > i, .subscription-soon { color: #9a6700; background: #fff4cc; }
.tone-red > i, .subscription-expired { color: #b42318; background: #feeceb; }
.tone-blue > i, .subscription-none { color: #3b7898; background: #edf4ff; }
.subscription-badge { display: inline-block; padding: 5px 9px; border-radius: 999px; font-size: .75rem; font-weight: 700; }
.row-expired td:first-child { border-left: 3px solid #dc3545; }
.row-active td:first-child { border-left: 3px solid #198754; }
.row-soon td:first-child { border-left: 3px solid #ffc107; }
.subscription-plan-table { font-size: .82rem; }
.subscription-data-table { font-size: .78rem; }
.subscription-data-table thead th { color: #667085; font-size: .7rem; font-weight: 700; white-space: nowrap; }
.subscription-data-table th,
.subscription-data-table td { padding-top: .55rem; padding-bottom: .55rem; }
.subscription-data-table td { vertical-align: middle; }
.payment-provider-note { color: #667085; font-size: .78rem; }
.reference-code { font-size: .72rem; color: #2d607e; background: #f1f7fa; padding: 2px 6px; border-radius: 6px; }
</style>
