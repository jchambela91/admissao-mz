<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import api from "../../services/api.js";

const router = useRouter();
const summary = ref(null);
const loading = ref(true);
const paying = ref(false);
const error = ref("");
const paymentMessage = ref("");
const payerPhone = ref("");
let paymentPolling = null;

const load = async (silent = false) => {
    if (!silent) loading.value = true;
    try {
        const response = await api.get("/subscriptions/me");
        summary.value = response.data;
        const digits = String(response.data.phone || "").replace(/\D/g, "");
        payerPhone.value = digits.startsWith("258") ? digits.slice(3) : digits.startsWith("0") ? digits.slice(1) : digits;
    } catch (err) {
        if (!silent) error.value = err.response?.data?.message || "Não foi possível carregar a subscrição.";
    } finally {
        if (!silent) loading.value = false;
    }
};

const pendingPayment = computed(() => summary.value?.recent_payments?.find(
    (payment) => ["pending", "processing"].includes(payment.status)
));

const startMpesaPayment = async () => {
    paying.value = true;
    error.value = "";
    paymentMessage.value = "";
    try {
        const response = await api.post("/subscriptions/me/payments/mpesa", {
            payer_phone: payerPhone.value
        });
        const payment = response.data.payment;
        if (payment) summary.value.recent_payments = [payment, ...(summary.value.recent_payments || [])].slice(0, 5);
        if (response.data.activated) {
            await load();
            paymentMessage.value = "Pagamento confirmado pelo M-Pesa. A subscrição está activa.";
        } else {
            paymentMessage.value = response.data.provider_message || "Pedido enviado. A subscrição será activada após confirmação do pagamento.";
        }
    } catch (err) {
        const failedPayment = err.response?.data?.payment;
        if (failedPayment) summary.value.recent_payments = [failedPayment, ...(summary.value.recent_payments || [])].slice(0, 5);
        error.value = err.response?.data?.message || "Não foi possível iniciar o pagamento M-Pesa.";
    } finally {
        paying.value = false;
    }
};

const paymentStatusLabel = (status) => ({
    pending: "Pendente",
    processing: "A aguardar confirmação",
    paid: "Pago",
    failed: "Falhou",
    cancelled: "Cancelado"
}[status] || status);

const statusLabels = {
    active: "Activa",
    expiring_soon: "A vencer",
    expired_grace: "Vencida · renovar",
    expired: "Vencida",
    never_subscribed: "Sem subscrição"
};

onMounted(async () => {
    await load();
    paymentPolling = window.setInterval(() => load(true), 7000);
});
onBeforeUnmount(() => {
    if (paymentPolling) window.clearInterval(paymentPolling);
});
</script>

<template>
    <main class="container py-4 subscription-page">
        <button class="btn btn-link px-0 mb-3" @click="router.back()"><i class="bi bi-arrow-left me-2"></i>Voltar</button>
        <div v-if="loading" class="text-center py-5"><span class="spinner-border text-primary"></span></div>
        <div v-else-if="error" class="alert alert-danger">{{ error }}</div>
        <template v-else-if="summary">
            <header class="mb-4"><span class="text-primary fw-bold text-uppercase small">Plano do estudante</span><h1 class="fw-bold">Subscrição mensal</h1><p class="text-muted">Acompanhe o estado do seu plano e os meios de pagamento disponíveis.</p></header>
            <section class="plan-card mb-4">
                <div class="plan-card-top"><span class="plan-icon"><i class="bi bi-stars"></i></span><span class="plan-status">{{ statusLabels[summary.subscription.status] }}</span></div>
                <h2>{{ Number(summary.plan?.amount || 0).toLocaleString('pt-MZ', { minimumFractionDigits: 2 }) }} MT <small>/ {{ summary.plan?.duration_days || 30 }} dias</small></h2>
                <p v-if="summary.subscription.expires_at">Válida até {{ new Date(summary.subscription.expires_at).toLocaleDateString('pt-MZ') }}.</p>
                <p v-else>Sem subscrição activa. Pode realizar os exames disponíveis e subscrever quando desejar.</p>
                <p v-if="summary.subscription.status === 'expired_grace'">A subscrição venceu. Pode continuar a realizar exames; renove nos próximos {{ summary.subscription.days_left }} dia(s) para manter o plano actualizado.</p>
                <p v-if="summary.subscription.status === 'expired'">A subscrição está vencida. As tentativas de exame continuam disponíveis; renove quando desejar.</p>
            </section>

            <div v-if="pendingPayment" class="alert alert-warning d-flex gap-2 align-items-start" role="status">
                <i class="bi bi-bell-fill mt-1"></i>
                <div><strong>Pedido de pagamento pendente</strong><p class="small mb-0">Foi enviado um pedido de {{ pendingPayment.provider === 'mpesa' ? 'M-Pesa' : 'e-Mola' }} no valor de {{ Number(pendingPayment.amount).toLocaleString('pt-MZ', { minimumFractionDigits: 2 }) }} MT. Verifique o telefone e confirme o PIN na interface da operadora; esta página acompanha a confirmação automaticamente.</p></div>
            </div>

            <section class="card border-0 shadow-sm mb-4">
                <div class="card-body p-4">
                    <h2 class="h5 fw-bold">Pagar com carteira móvel</h2>
                    <p class="text-muted mb-3">Escolha a carteira associada ao seu número. A subscrição será activada após confirmação segura do pagamento.</p>
                    <div v-if="error" class="alert alert-danger py-2">{{ error }}</div>
                    <div v-if="paymentMessage" class="alert alert-info py-2">{{ paymentMessage }}</div>
                    <div class="row g-3">
                        <div class="col-md-6">
                            <label class="form-label small fw-semibold" for="mpesa-phone">Número M-Pesa</label>
                            <div class="input-group mb-2"><span class="input-group-text">+258</span><input id="mpesa-phone" v-model="payerPhone" class="form-control" type="tel" inputmode="numeric" placeholder="84 123 4567" maxlength="16"></div>
                            <button class="wallet-option" :disabled="paying || !summary.payment_providers.mpesa.enabled" @click="startMpesaPayment"><span class="wallet-logo mpesa">M</span><span><strong>{{ paying ? 'A enviar pedido...' : 'Pagar com M-Pesa' }}</strong><small>{{ summary.payment_providers.mpesa.message }}</small></span><i v-if="!summary.payment_providers.mpesa.enabled" class="bi bi-lock ms-auto"></i></button>
                        </div>
                        <div class="col-md-6"><button class="wallet-option" disabled><span class="wallet-logo emola">e</span><span><strong>e-Mola</strong><small>{{ summary.payment_providers.emola.message }}</small></span><i class="bi bi-lock ms-auto"></i></button></div>
                    </div>
                    <p class="small text-warning mt-3 mb-0"><i class="bi bi-info-circle me-1"></i>Um pedido aceite pelo gateway ainda não confirma o pagamento. A subscrição só será activada depois da confirmação validada. Nunca introduza PIN, token ou chave nesta página.</p>
                </div>
            </section>

            <section class="card border-0 shadow-sm mb-4" v-if="summary.recent_payments?.length">
                <div class="card-body p-4"><h2 class="h5 fw-bold">Os seus pagamentos recentes</h2>
                    <div v-for="payment in summary.recent_payments" :key="payment.id" class="payment-row">
                        <div><strong>{{ payment.provider === 'mpesa' ? 'M-Pesa' : 'e-Mola' }}</strong><small class="d-block text-muted">{{ payment.external_reference }} · {{ new Date(payment.createdAt).toLocaleString('pt-MZ') }}</small></div>
                        <div class="text-end"><strong>{{ Number(payment.amount).toLocaleString('pt-MZ', { minimumFractionDigits: 2 }) }} MT</strong><small class="d-block text-muted">{{ paymentStatusLabel(payment.status) }}</small></div>
                    </div>
                </div>
            </section>

            <section class="card border-0 shadow-sm"><div class="card-body p-4"><h2 class="h5 fw-bold">Actividade de exames</h2><p class="mb-1">Tentativas realizadas: {{ summary.attempts.total }}</p><p class="text-muted mb-0">Pode iniciar novas tentativas nos exames disponíveis, independentemente do estado da subscrição.</p></div></section>
        </template>
    </main>
</template>

<style scoped>
.subscription-page { max-width: 920px; }
.plan-card { padding: 26px; border-radius: 20px; color: #fff; background: linear-gradient(120deg, #3b7898, #2d607e 65%, #234d68); box-shadow: 0 16px 35px #2d607e30; }
.plan-card-top { display: flex; justify-content: space-between; align-items: center; }
.plan-icon { width: 44px; height: 44px; display: grid; place-items: center; border-radius: 14px; background: #ffffff25; font-size: 1.2rem; }
.plan-status { padding: 6px 10px; border-radius: 999px; background: #ffffff2c; font-size: .8rem; font-weight: 700; }
.plan-card h2 { margin: 20px 0 8px; font-size: 2rem; font-weight: 800; }
.plan-card h2 small { font-size: .9rem; font-weight: 500; }
.plan-card p { margin: 6px 0 0; color: #e5edff; }
.wallet-option { display: flex; align-items: center; gap: 12px; width: 100%; padding: 14px; border: 1px solid #e4eaf1; border-radius: 13px; background: #f8fafc; text-align: left; opacity: .78; }
.wallet-option:not(:disabled) { opacity: 1; border-color: #bdd8e5; background: #f1f7fa; cursor: pointer; }
.wallet-logo { width: 40px; height: 40px; display: grid; place-items: center; border-radius: 12px; color: white; font-size: 1.15rem; font-weight: 900; }
.mpesa { background: #e32227; }.emola { background: #ec8a19; }
.wallet-option strong,.wallet-option small { display: block; }.wallet-option small { color: #697586; font-size: .7rem; }
.payment-row { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 13px 0; border-top: 1px solid #edf0f4; font-size: .88rem; }
</style>
