<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { Modal } from "bootstrap";
import api from "../services/api.js";

const data = ref({ plan: null, clients: [], payments: [] });
const loading = ref(false);
const savingPlan = ref(false);
const error = ref("");
const success = ref("");
const filter = ref("all");
const price = ref("");
const editingPrice = ref(false);
const paymentModalElement = ref(null);
let paymentModal = null;
const manualPayment = ref({ client_id: "", payer_phone: "", provider: "mpesa" });
const sendingManualPayment = ref(false);
const manualPaymentError = ref("");
const manualPaymentMessage = ref("");
const manualPaymentResult = ref(null);

const load = async () => {
    loading.value = true;
    error.value = "";
    try {
        const response = await api.get("/subscriptions/admin");
        data.value = response.data;
        price.value = response.data.plan?.amount || "";
    } catch (err) {
        error.value = err.response?.data?.message || "Não foi possível carregar subscrições.";
    } finally {
        loading.value = false;
    }
};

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
    pending: "text-bg-secondary",
    processing: "text-bg-warning",
    cancelled: "text-bg-light border text-dark"
}[status] || "text-bg-secondary");

const filteredClients = computed(() => filter.value === "all"
    ? data.value.clients
    : data.value.clients.filter((client) => client.subscription_status === filter.value));

const counts = computed(() => data.value.clients.reduce((result, client) => {
    result[client.subscription_status] = (result[client.subscription_status] || 0) + 1;
    return result;
}, {}));

const expiredCount = computed(() => (counts.value.expired || 0) + (counts.value.expired_grace || 0));

const selectedClient = computed(() => data.value.clients.find(
    (client) => String(client.id) === String(manualPayment.value.client_id)
));

const normalizePhone = (value) => {
    const digits = String(value || "").replace(/\D/g, "");
    return digits.startsWith("258") ? digits.slice(3) : digits.startsWith("0") ? digits.slice(1) : digits;
};

watch(selectedClient, (client) => {
    if (client) manualPayment.value.payer_phone = normalizePhone(client.phone);
});

const savePlan = async () => {
    savingPlan.value = true;
    error.value = "";
    success.value = "";
    try {
        const response = await api.put("/subscriptions/admin/plan", {
            amount: Number(price.value),
            duration_days: 30
        });
        data.value.plan = response.data.plan;
        price.value = response.data.plan.amount;
        editingPrice.value = false;
        success.value = "Preço mensal actualizado.";
    } catch (err) {
        error.value = err.response?.data?.message || "Não foi possível guardar o preço.";
    } finally {
        savingPlan.value = false;
    }
};

const openManualPayment = () => {
    manualPayment.value = { client_id: "", payer_phone: "", provider: "mpesa" };
    manualPaymentError.value = "";
    manualPaymentMessage.value = "";
    manualPaymentResult.value = null;
    paymentModal?.show();
};

const sendManualPayment = async () => {
    sendingManualPayment.value = true;
    manualPaymentError.value = "";
    manualPaymentMessage.value = "";
    manualPaymentResult.value = null;
    try {
        if (manualPayment.value.provider !== "mpesa") {
            throw new Error("A integração e-Mola ainda não está configurada.");
        }
        const response = await api.post("/subscriptions/admin/payments/mpesa", {
            client_id: Number(manualPayment.value.client_id),
            payer_phone: manualPayment.value.payer_phone
        });
        manualPaymentResult.value = response.data.payment || null;
        manualPaymentMessage.value = response.data.activated
            ? "Pagamento confirmado pelo M-Pesa. A subscrição do aluno foi activada por 30 dias."
            : response.data.provider_message || "Pedido encaminhado. A subscrição será activada depois da confirmação do pagamento.";
        await load();
    } catch (err) {
        manualPaymentResult.value = err.response?.data?.payment || null;
        manualPaymentError.value = err.response?.data?.message || err.message || "Não foi possível iniciar a cobrança.";
    } finally {
        sendingManualPayment.value = false;
    }
};

const formatDate = (value) => value
    ? new Date(value).toLocaleDateString("pt-MZ", { day: "2-digit", month: "short", year: "numeric" })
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
                <p class="text-muted mb-0">Estado dos alunos, vencimentos e pagamentos móveis.</p>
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
                { label: 'Sem subscrição', value: counts.never_subscribed || 0, tone: 'blue', icon: 'bi-person-plus' }
            ]" :key="card.label" class="col-6 col-xl-3">
                <article class="subscription-stat" :class="`tone-${card.tone}`">
                    <i :class="`bi ${card.icon}`"></i>
                    <div><span>{{ card.label }}</span><strong>{{ card.value }}</strong></div>
                </article>
            </div>
        </section>

        <section class="card border-0 shadow-sm mb-4">
            <div class="card-body">
                <div>
                    <h2 class="h5 fw-bold mb-1">Preço da subscrição mensal</h2>
                    <p class="text-muted small mb-0">O novo preço aplica-se às próximas cobranças. Duração: 30 dias.</p>
                </div>
                <form v-if="!data.plan || editingPrice" class="d-flex flex-wrap align-items-end gap-2 mt-3" @submit.prevent="savePlan">
                    <label class="small fw-semibold">Valor mensal (MZN)
                        <input v-model="price" class="form-control form-control-sm mt-1" type="number" min="1" step="0.01" required>
                    </label>
                    <button class="btn btn-sm btn-primary" :disabled="savingPlan">
                        {{ savingPlan ? 'A guardar...' : data.plan ? 'Actualizar valor' : 'Guardar preço' }}
                    </button>
                    <button v-if="data.plan" type="button" class="btn btn-sm btn-light" @click="editingPrice = false; price = data.plan.amount">Cancelar</button>
                </form>
                <div v-if="data.plan" class="table-responsive mt-3">
                    <table class="table table-sm table-bordered align-middle mb-0 subscription-plan-table">
                        <thead class="table-light"><tr><th>Plano</th><th>Valor</th><th>Duração</th><th class="text-end">Acção</th></tr></thead>
                        <tbody><tr>
                            <td>{{ data.plan.name }}</td>
                            <td class="fw-bold">{{ formatMoney(data.plan.amount) }}</td>
                            <td>{{ data.plan.duration_days }} dias</td>
                            <td class="text-end"><button type="button" class="btn btn-sm btn-outline-primary" @click="editingPrice = true">Actualizar</button></td>
                        </tr></tbody>
                    </table>
                </div>
            </div>
        </section>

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

        <section class="card border-0 shadow-sm">
            <div class="card-header bg-white border-0 pt-4 px-4">
                <h2 class="h5 fw-bold mb-1">Pagamentos recentes</h2>
                <p class="text-muted small mb-0">Até 100 movimentos. Pagamentos confirmados serão reflectidos no painel financeiro.</p>
            </div>
            <div class="table-responsive">
                <table class="table align-middle mb-0 subscription-data-table">
                    <thead><tr><th class="ps-4">Aluno</th><th>Método</th><th>Referência</th><th>Mês pago</th><th>Valor</th><th>Estado</th><th>Data</th></tr></thead>
                    <tbody>
                        <tr v-if="!data.payments.length"><td colspan="7" class="text-center text-muted py-4">Ainda não há pagamentos registados.</td></tr>
                        <tr v-for="payment in data.payments" :key="payment.id">
                            <td class="ps-4">{{ payment.client?.name }}</td><td>{{ payment.provider === 'mpesa' ? 'M-Pesa' : 'e-Mola' }}</td>
                            <td>{{ payment.provider_reference || payment.external_reference }}</td><td>{{ payment.mpesaTransaction?.payment_month || '—' }}</td><td>{{ formatMoney(payment.amount) }}</td>
                            <td><span class="badge" :class="paymentStatusClass(payment.status)">{{ payment.status }}</span></td><td>{{ formatDate(payment.createdAt) }}</td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </section>

        <div ref="paymentModalElement" class="modal fade" tabindex="-1" aria-labelledby="manualPaymentTitle" aria-hidden="true">
            <div class="modal-dialog modal-dialog-centered">
                <form class="modal-content border-0 shadow" @submit.prevent="sendManualPayment">
                    <div class="modal-header">
                        <div><h2 id="manualPaymentTitle" class="modal-title h5 fw-bold">Subscrição manual</h2><p class="text-muted small mb-0">Enviar pedido de pagamento para a carteira do aluno.</p></div>
                        <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Fechar"></button>
                    </div>
                    <div class="modal-body">
                        <div v-if="manualPaymentError" class="alert alert-danger py-2">{{ manualPaymentError }}</div>
                        <div v-if="manualPaymentMessage" class="alert" :class="manualPaymentResult?.status === 'paid' ? 'alert-success' : 'alert-info'">
                            <strong>{{ manualPaymentResult?.status === 'paid' ? 'Pagamento confirmado' : 'Pedido enviado' }}</strong>
                            <div class="small mt-1">{{ manualPaymentMessage }}</div>
                            <small v-if="manualPaymentResult" class="d-block mt-2">Referência: {{ manualPaymentResult.provider_reference || manualPaymentResult.external_reference }}</small>
                        </div>
                        <label class="form-label small fw-semibold" for="manual-payment-client">Aluno</label>
                        <select id="manual-payment-client" v-model="manualPayment.client_id" class="form-select form-select-sm mb-3" required>
                            <option value="" disabled>Seleccione um aluno</option>
                            <option v-for="client in data.clients" :key="client.id" :value="String(client.id)">{{ client.name }} · {{ client.phone }}</option>
                        </select>
                        <label class="form-label small fw-semibold" for="manual-payment-phone">Número da carteira</label>
                        <div class="input-group input-group-sm mb-3"><span class="input-group-text">+258</span><input id="manual-payment-phone" v-model="manualPayment.payer_phone" class="form-control" type="tel" inputmode="numeric" maxlength="16" placeholder="84 123 4567" required></div>
                        <label class="form-label small fw-semibold" for="manual-payment-provider">Método de pagamento</label>
                        <select id="manual-payment-provider" v-model="manualPayment.provider" class="form-select form-select-sm" required>
                            <option value="mpesa">M-Pesa {{ data.payment_providers?.mpesa?.enabled ? '(disponível)' : '(não configurado)' }}</option>
                            <option value="emola">e-Mola (indisponível — integração pendente)</option>
                        </select>
                        <div class="payment-provider-note mt-3"><i class="bi bi-shield-lock me-1"></i>O aluno confirma o PIN no telefone, na interface da operadora. O sistema nunca solicita nem guarda o PIN.</div>
                        <div v-if="manualPayment.provider === 'emola'" class="alert alert-warning py-2 mt-3 mb-0">e-Mola ainda não está disponível: falta integrar e configurar a API oficial do provedor.</div>
                    </div>
                    <div class="modal-footer">
                        <button type="button" class="btn btn-sm btn-light" data-bs-dismiss="modal">Fechar</button>
                        <button type="submit" class="btn btn-sm btn-primary" :disabled="sendingManualPayment || !selectedClient || !data.plan || !data.payment_providers?.mpesa?.enabled || manualPayment.provider !== 'mpesa'">
                            <span v-if="sendingManualPayment" class="spinner-border spinner-border-sm me-1"></span>
                            {{ sendingManualPayment ? 'A aguardar operadora...' : 'Enviar pedido M-Pesa' }}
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
.subscription-grace { color: #6941c6; background: #f0ebff; }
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
</style>
