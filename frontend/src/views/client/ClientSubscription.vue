<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import api from "../../services/api.js";
import { clearSubscriptionCache } from "../../utils/clientSubscription.js";

const router = useRouter();
const route = useRoute();

const summary = ref(null);
const loading = ref(true);
const paying = ref(false);
const error = ref("");
const success = ref("");
const payerPhone = ref("");
const proofReference = ref("");
const selectedPlanCode = ref("monthly");
const provider = ref("mpesa");
let paymentPolling = null;

const blocked = computed(() => route.query.blocked === "1");

const load = async (silent = false) => {
    if (!silent) loading.value = true;
    try {
        const response = await api.get("/subscriptions/me");
        summary.value = response.data;
        const digits = String(response.data.phone || "").replace(/\D/g, "");
        if (!payerPhone.value) {
            payerPhone.value = digits.startsWith("258")
                ? digits.slice(3)
                : digits.startsWith("0")
                    ? digits.slice(1)
                    : digits;
        }
        if (response.data.subscription?.status === "active" || response.data.subscription?.status === "expiring_soon") {
            clearSubscriptionCache();
        }
    } catch (err) {
        if (!silent) error.value = err.response?.data?.message || "Não foi possível carregar a subscrição.";
    } finally {
        if (!silent) loading.value = false;
    }
};

const plans = computed(() => summary.value?.plans?.length
    ? summary.value.plans
    : summary.value?.plan
        ? [summary.value.plan]
        : []);

const selectedPlan = computed(() => plans.value.find(
    (plan) => plan.code === selectedPlanCode.value
) || plans.value[0] || null);

const pendingPayment = computed(() => summary.value?.pending_payment || null);

const isActive = computed(() => ["active", "expiring_soon"].includes(summary.value?.subscription?.status));

const isManualPending = computed(() => Boolean(pendingPayment.value));

const providerLabel = computed(() => (provider.value === "emola" ? "e-Mola" : "M-Pesa"));
const merchantCode = computed(() => summary.value?.payment_providers?.emola?.merchant_code || "");

const planLabel = (plan) => (plan?.code === "fortnightly" ? "Quinzenal" : "Mensal");

const planDays = (plan) => Number(plan?.duration_days || (plan?.code === "fortnightly" ? 15 : 30));

const money = (value) => `${Number(value || 0).toLocaleString("pt-MZ", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
})} MT`;

const requestPayment = async () => {
    paying.value = true;
    error.value = "";
    success.value = "";

    try {
        if (!selectedPlan.value) throw new Error("Escolha um plano.");
        if (provider.value === "emola" && !proofReference.value.trim()) {
            throw new Error("Indique o código do comprovativo e-Mola.");
        }

        const response = await api.post("/subscriptions/me/payments/manual", {
            plan_code: selectedPlan.value.code,
            provider: provider.value,
            payer_phone: payerPhone.value,
            proof_reference: proofReference.value.trim() || null
        });

        success.value = response.data.message;
        await load(true);
    } catch (err) {
        error.value = err.response?.data?.message || err.message || "Não foi possível registar o pedido.";
    } finally {
        paying.value = false;
    }
};

const statusLabels = {
    active: "Activa",
    expiring_soon: "A vencer",
    expired_grace: "Vencida · renovar",
    expired: "Vencida",
    never_subscribed: "Sem subscrição"
};

onMounted(async () => {
    await load();
    paymentPolling = window.setInterval(() => load(true), 8000);
});

onBeforeUnmount(() => {
    if (paymentPolling) window.clearInterval(paymentPolling);
});
</script>

<template>
    <main class="container py-4 subscription-page">
        <button class="btn btn-link px-0 mb-3" @click="router.back()"><i class="bi bi-arrow-left me-2"></i>Voltar</button>

        <div v-if="loading" class="text-center py-5"><span class="spinner-border text-primary"></span></div>
        <div v-else-if="error && !summary" class="alert alert-danger">{{ error }}</div>

        <template v-else-if="summary">
            <header class="mb-4">
                <span class="text-primary fw-bold text-uppercase small">Plano do estudante</span>
                <h1 class="fw-bold">Subscrição</h1>
                <p class="text-muted">Escolha o plano, pague por M-Pesa ou e-Mola e aguarde a validação do administrador.</p>
            </header>

            <div v-if="blocked && !isActive" class="alert alert-warning d-flex gap-2 align-items-start" role="status">
                <i class="bi bi-lock-fill mt-1"></i>
                <div>
                    <strong>Acesso ao painel bloqueado</strong>
                    <p class="small mb-0">A sua subscrição ainda não está activa. Conclua o pagamento e envie o comprovativo; o painel abre assim que o admin validar.</p>
                </div>
            </div>

            <!-- Contactos de pagamento -->

            <section class="pay-contacts mb-4">
                <div class="pay-contacts-head">
                    <span class="pay-contacts-icon"><i class="bi bi-wallet2"></i></span>
                    <div>
                        <h2 class="h6 fw-bold mb-0">Contactos de pagamento</h2>
                        <small class="text-muted">Pague o plano por M-Pesa ou e-Mola e envie o comprovativo para o mesmo número, indicando a referência do pedido.</small>
                    </div>
                </div>
                <div class="pay-contacts-grid">
                    <a class="pay-contact" href="tel:+258845581955">
                        <span class="pay-contact-provider">M-Pesa</span>
                        <strong>84 558 1955</strong>
                        <small>Envie o comprovativo para este número</small>
                    </a>
                    <a class="pay-contact" href="tel:+258875581955">
                        <span class="pay-contact-provider">e-Mola</span>
                        <strong>87 558 1955</strong>
                        <small>Envie o comprovativo para este número</small>
                    </a>
                </div>
            </section>
            <section class="plan-card mb-4">
                <div class="plan-card-top">
                    <span class="plan-icon"><i class="bi bi-stars"></i></span>
                    <span class="plan-status">{{ statusLabels[summary.subscription.status] }}</span>
                </div>
                <h2 v-if="isActive">{{ money(summary.plan?.amount) }} <small>/ {{ summary.plan?.duration_days || 30 }} dias</small></h2>
                <h2 v-else>Subscrição inactiva</h2>
                <p v-if="summary.subscription.expires_at">Válida até {{ new Date(summary.subscription.expires_at).toLocaleDateString('pt-MZ') }}.</p>
                <p v-else>Sem subscrição activa. Escolha um plano abaixo para desbloquear o painel de estudos.</p>
                <p v-if="summary.subscription.status === 'expired_grace' || summary.subscription.status === 'expired'">
                    O painel de estudos fica bloqueado até a renovação ser validada.
                </p>
            </section>

            <!-- Plano por validar -->
            <section v-if="isManualPending" class="card border-0 shadow-sm mb-4 pending-card">
                <div class="card-body p-4">
                    <div class="d-flex justify-content-between align-items-start gap-3">
                        <div>
                            <span class="badge text-bg-warning mb-2">Aguarda validação</span>
                            <h2 class="h5 fw-bold mb-1">Pedido registado</h2>
                            <p class="text-muted small mb-0">
                                Referência <strong class="text-dark">{{ pendingPayment.external_reference }}</strong>
                                · {{ money(pendingPayment.amount) }}
                                · {{ pendingPayment.provider === "emola" ? "e-Mola" : "M-Pesa" }}
                            </p>
                        </div>
                        <i class="bi bi-hourglass-split fs-3 text-warning"></i>
                    </div>
                    <div class="pending-instructions mt-3">
                        <p class="mb-1">Envie o comprovativo para a equipa (WhatsApp ou balcão) indicando a referência acima.</p>
                        <p v-if="pendingPayment.provider === 'emola'" class="mb-0">
                            e-Mola: pague para o código de comerciante <strong>{{ merchantCode || "indicado pela equipa" }}</strong>
                            <template v-if="pendingPayment.proof_reference"> · comprovativo {{ pendingPayment.proof_reference }}</template>.
                        </p>
                        <p v-if="pendingPayment.proof_reference" class="mb-0 small text-muted">
                            Comprovativo registado: {{ pendingPayment.proof_reference }}
                        </p>
                    </div>
                    <button class="btn btn-sm btn-outline-primary mt-3" :disabled="loading" @click="load(true)">
                        <i class="bi bi-arrow-clockwise me-1"></i>Verificar estado
                    </button>
                </div>
            </section>

            <!-- Escolha do plano e método -->
            <section v-if="!isManualPending" class="card border-0 shadow-sm mb-4">
                <div class="card-body p-4">
                    <h2 class="h5 fw-bold">Novo pagamento</h2>
                    <p class="text-muted mb-3">O acesso é liberado manualmente depois de o admin confirmar o pagamento.</p>

                    <div v-if="error" class="alert alert-danger py-2">{{ error }}</div>
                    <div v-if="success" class="alert alert-success py-2">{{ success }}</div>

                    <div class="row g-3 mb-3">
                        <div v-for="plan in plans" :key="plan.id" class="col-md-6">
                            <button
                                type="button"
                                class="plan-choice"
                                :class="{ active: selectedPlan?.id === plan.id }"
                                @click="selectedPlanCode = plan.code"
                            >
                                <span class="plan-choice-head">
                                    <strong>{{ planLabel(plan) }}</strong>
                                    <i class="bi" :class="selectedPlan?.id === plan.id ? 'bi-check-circle-fill' : 'bi-circle'"></i>
                                </span>
                                <span class="plan-choice-price">{{ money(plan.amount) }}</span>
                                <small>{{ planDays(plan) }} dias de acesso</small>
                            </button>
                        </div>
                    </div>

                    <div class="row g-3">
                        <div class="col-md-6">
                            <label class="form-label small fw-semibold" for="sub-method">Método de pagamento</label>
                            <select id="sub-method" v-model="provider" class="form-select">
                                <option value="mpesa">M-Pesa</option>
                                <option value="emola">e-Mola</option>
                            </select>
                        </div>
                        <div class="col-md-6">
                            <label class="form-label small fw-semibold" for="sub-phone">Número {{ providerLabel }}</label>
                            <div class="input-group">
                                <span class="input-group-text">+258</span>
                                <input id="sub-phone" v-model="payerPhone" class="form-control" type="tel" inputmode="numeric" maxlength="16" placeholder="84 123 4567">
                            </div>
                        </div>
                        <div class="col-12">
                            <label class="form-label small fw-semibold" for="sub-proof">Código do comprovativo (opcional nesta fase)</label>
                            <input id="sub-proof" v-model="proofReference" class="form-control" type="text" maxlength="150" placeholder="Ex.: 8A1B2C3D4E">
                            <small class="text-muted">
                                Pode registar o pedido agora e enviar o comprovativo depois.
                                <template v-if="provider === 'emola'">e-Mola usa o código de comerciante <strong>{{ merchantCode || "indicado pela equipa" }}</strong>.</template>
                            </small>
                        </div>
                    </div>

                    <div class="alert alert-info py-2 small mt-3 mb-0">
                        <i class="bi bi-info-circle me-1"></i>
                        A referência gerada identifica o plano (mensal ou quinzenal). Ao aprovar, o admin activa exactamente os dias desse plano.
                    </div>

                    <button class="btn btn-primary mt-3" :disabled="paying || !selectedPlan" @click="requestPayment">
                        <span v-if="paying" class="spinner-border spinner-border-sm me-2"></span>
                        Gerar referência e pedir validação
                    </button>
                </div>
            </section>

            <section v-if="isActive" class="card border-0 shadow-sm mb-4 access-ok">
                <div class="card-body p-4 d-flex flex-wrap align-items-center justify-content-between gap-3">
                    <div>
                        <h2 class="h5 fw-bold mb-1"><i class="bi bi-unlock-fill me-2"></i>Painel desbloqueado</h2>
                        <p class="text-muted small mb-0">A subscrição está activa. Pode continuar os seus estudos.</p>
                    </div>
                    <button class="btn btn-primary" @click="router.push({ name: 'ClientDashboard' })">
                        Ir para o painel <i class="bi bi-arrow-right ms-2"></i>
                    </button>
                </div>
            </section>

            <section class="card border-0 shadow-sm mb-4" v-if="summary.recent_payments?.length">
                <div class="card-body p-4">
                    <h2 class="h5 fw-bold">Os seus pagamentos recentes</h2>
                    <div v-for="item in summary.recent_payments" :key="item.id" class="payment-row">
                        <div>
                            <strong>{{ item.provider === "mpesa" ? "M-Pesa" : "e-Mola" }}</strong>
                            <small class="d-block text-muted">{{ item.external_reference }} · {{ new Date(item.createdAt).toLocaleString("pt-MZ") }}</small>
                        </div>
                        <div class="text-end">
                            <strong>{{ money(item.amount) }}</strong>
                            <small class="d-block text-muted">{{ item.status }}</small>
                        </div>
                    </div>
                </div>
            </section>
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
.plan-choice { width: 100%; height: 100%; padding: 14px; border: 1px solid #e4eaf1; border-radius: 14px; background: #f8fafc; text-align: left; display: flex; flex-direction: column; gap: 4px; }
.plan-choice.active { border-color: #2d607e; background: #f1f7fa; box-shadow: 0 0 0 2px #2d607e20; }
.plan-choice-head { display: flex; justify-content: space-between; align-items: center; font-size: .95rem; }
.plan-choice-price { font-size: 1.35rem; font-weight: 800; color: #2d607e; }
.plan-choice small { color: #697586; font-size: .72rem; }
.pending-instructions { padding: 12px; border-radius: 12px; background: #fffbf0; border: 1px solid #ffe6a8; font-size: .82rem; color: #6b5300; }
.access-ok { border-left: 4px solid #198754 !important; }
.pay-contacts { padding: 18px 20px; border-radius: 16px; background: #fff; border: 1px solid #e4eaf1; box-shadow: 0 10px 25px #16324f0a; }
.pay-contacts-head { display: flex; align-items: center; gap: 12px; margin-bottom: 14px; }
.pay-contacts-icon { width: 38px; height: 38px; display: grid; place-items: center; border-radius: 12px; background: #eef6fb; color: #2d607e; font-size: 1.05rem; flex: 0 0 auto; }
.pay-contacts-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.pay-contact { display: flex; flex-direction: column; gap: 2px; padding: 13px 15px; border: 1px solid #e4eaf1; border-radius: 14px; background: #f8fafc; color: inherit; text-decoration: none; transition: .18s ease; }
.pay-contact:hover { border-color: #2d607e; background: #f1f7fa; color: inherit; }
.pay-contact-provider { font-size: .7rem; font-weight: 700; letter-spacing: .07em; text-transform: uppercase; color: #697586; }
.pay-contact strong { font-size: 1.15rem; font-weight: 800; color: #2d607e; letter-spacing: .04em; }
.pay-contact small { font-size: .72rem; color: #8a97a6; }
.payment-row { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 13px 0; border-top: 1px solid #edf0f4; font-size: .88rem; }
@media (max-width: 576px) { .pay-contacts-grid { grid-template-columns: 1fr; } }
.payment-row { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 13px 0; border-top: 1px solid #edf0f4; font-size: .88rem; }
</style>
