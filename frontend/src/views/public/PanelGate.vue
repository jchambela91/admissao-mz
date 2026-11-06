<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from "vue";
import { useRouter } from "vue-router";
import api from "../../services/api.js";
import { useClientAuthStore } from "../../stores/clientAuthStore.js";

const props = defineProps({
    panel: {
        type: String,
        required: true
    }
});

const router = useRouter();
const authStore = useClientAuthStore();

const loading = ref(true);
const loadError = ref("");
const config = ref({ panels: [] });
const clientPanels = ref([]);
const modalOpen = ref(false);
const step = ref("register");
const error = ref("");
const submitting = ref(false);
const loginMode = ref(false);
const payment = ref(null);
const countdown = ref(0);
const waiting = ref(false);
const successMessage = ref("");
const highlights = ref([]);

let countdownTimer = null;
let redirectTimer = null;
let confirmTimer = null;
let livePolling = null;

const content = computed(() => ({
    scholarships: {
        eyebrow: "OPORTUNIDADES ACADÉMICAS",
        icon: "bi-award-fill",
        title: "Bolsas de Estudo",
        lead: "Descubra bolsas nacionais e internacionais publicadas pela equipa ADMISSÃO MZ e candidate-se num só lugar.",
        benefits: [
            "Bolsas publicadas e actualizadas pela equipa",
            "Candidatura directa com a sua motivação",
            "Acompanhe o estado de cada candidatura",
            "Filtros por nível, localização e prazo"
        ]
    },
    cv: {
        eyebrow: "CURRÍCULO PROFISSIONAL",
        icon: "bi-file-earmark-person-fill",
        title: "Criação de CV",
        lead: "Construa um currículo bonito e profissional em minutos, com modelos prontos para imprimir ou guardar em PDF.",
        benefits: [
            "6 modelos com designs distintos",
            "Pré-visualização em tempo real",
            "Guardado na sua conta para editar depois",
            "Impressão e PDF em formato A4"
        ]
    }
}[props.panel] || {
    eyebrow: "PAINEL",
    icon: "bi-grid",
    title: "Painel",
    lead: "",
    benefits: []
}));

const panelConfig = computed(() => config.value.panels?.find((item) => item.key === props.panel) || null);
const panelStatus = computed(() => clientPanels.value.find((item) => item.key === props.panel) || null);
const hasAccess = computed(() => Boolean(panelStatus.value?.has_access));
const simulated = computed(() => Boolean(config.value.simulated ?? panelStatus.value?.simulated));
const currentAmount = computed(() =>
    Number(panelStatus.value?.amount ?? panelConfig.value?.amount ?? 0)
);
const standardAmount = computed(() =>
    Number(panelStatus.value?.standard_amount ?? panelConfig.value?.amount ?? 0)
);
const hasSubscriberPrice = computed(() =>
    Boolean(panelStatus.value?.subscriber) &&
    currentAmount.value > 0 &&
    currentAmount.value < standardAmount.value
);
const formatAmount = (value) => `${Number(value || 0).toLocaleString("pt-MZ", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
})} MT`;
const formattedPrice = computed(() => (panelConfig.value ? formatAmount(currentAmount.value) : "—"));

const waitingProgress = computed(() => {
    const total = Number(payment.value?.confirm_after_seconds || config.value.confirm_after_seconds || 5);
    const remaining = Number(countdown.value || 0);
    return Math.min(100, Math.max(0, ((total - remaining) / total) * 100));
});

const registerForm = reactive({
    name: "",
    address: "",
    phone: "",
    email: "",
    profession: "",
    password: "",
    password_confirmation: ""
});

const loginForm = reactive({
    email: "",
    password: ""
});

const payerPhone = ref("");

const localPhone = (value) => {
    const digits = String(value || "").replace(/\D/g, "");
    return digits.startsWith("258") ? digits.slice(3) : digits.startsWith("0") ? digits.slice(1) : digits;
};

const openModal = () => {
    error.value = "";
    payment.value = null;
    waiting.value = false;
    countdown.value = 0;
    successMessage.value = "";
    step.value = authStore.token ? "payment" : "register";
    payerPhone.value = localPhone(authStore.client?.phone || registerForm.phone);
    loginMode.value = false;
    modalOpen.value = true;
    document.body.style.overflow = "hidden";
};

const closeModal = () => {
    if (waiting.value) return;
    modalOpen.value = false;
    document.body.style.overflow = "";
    clearTimers();
};

const clearTimers = () => {
    if (countdownTimer) window.clearInterval(countdownTimer);
    if (redirectTimer) window.clearTimeout(redirectTimer);
    if (confirmTimer) window.clearTimeout(confirmTimer);
    if (livePolling) window.clearInterval(livePolling);
    countdownTimer = null;
    redirectTimer = null;
    confirmTimer = null;
    livePolling = null;
};

const redirectToPanel = () => {
    const target = panelConfig.value?.route || (props.panel === "cv" ? "ClientCv" : "ClientScholarships");
    router.replace({ name: target });
};

const load = async () => {
    loading.value = true;
    loadError.value = "";

    try {
        const [configResponse, highlightResponse] = await Promise.all([
            api.get("/panels"),
            props.panel === "scholarships"
                ? api.get("/scholarships/highlights?limit=3").catch(() => null)
                : Promise.resolve(null)
        ]);

        config.value = configResponse.data;
        highlights.value = highlightResponse?.data?.scholarships || [];

        if (authStore.token) {
            try {
                const statusResponse = await api.get("/panels/me");
                clientPanels.value = statusResponse.data.panels || [];
            } catch (statusError) {
                if ([401, 403].includes(statusError.response?.status)) {
                    authStore.logout();
                    clientPanels.value = [];
                } else {
                    throw statusError;
                }
            }
        }

        if (hasAccess.value) {
            redirectToPanel();
            return;
        }

        if (panelConfig.value && !panelConfig.value.active) {
            return;
        }

        openModal();
    } catch (err) {
        loadError.value = err.response?.data?.message || "Não foi possível carregar este painel.";
    } finally {
        loading.value = false;
    }
};

const submitRegister = async () => {
    error.value = "";

    if (!registerForm.name.trim() || !registerForm.address.trim() || !registerForm.phone.trim() || !registerForm.email.trim() || !registerForm.password) {
        error.value = "Preencha todos os campos obrigatórios.";
        return;
    }

    if (registerForm.password.length < 6) {
        error.value = "A password deve ter pelo menos 6 caracteres.";
        return;
    }

    if (registerForm.password !== registerForm.password_confirmation) {
        error.value = "As passwords não coincidem.";
        return;
    }

    submitting.value = true;

    try {
        await authStore.register({
            name: registerForm.name.trim(),
            address: registerForm.address.trim(),
            phone: registerForm.phone.trim(),
            email: registerForm.email.trim(),
            profession: registerForm.profession.trim(),
            password: registerForm.password
        });

        await authStore.login(registerForm.email.trim(), registerForm.password);
        payerPhone.value = localPhone(registerForm.phone);
        step.value = "payment";
    } catch (err) {
        error.value = err.response?.data?.message || err.message || "Não foi possível criar a conta.";
    } finally {
        submitting.value = false;
    }
};

const submitLogin = async () => {
    error.value = "";

    if (!loginForm.email.trim() || !loginForm.password) {
        error.value = "Indique o email e a password.";
        return;
    }

    submitting.value = true;

    try {
        await authStore.login(loginForm.email.trim(), loginForm.password);
        const statusResponse = await api.get("/panels/me");
        clientPanels.value = statusResponse.data.panels || [];

        if (hasAccess.value) {
            closeModal();
            redirectToPanel();
            return;
        }

        payerPhone.value = localPhone(authStore.client?.phone || "");
        step.value = "payment";
    } catch (err) {
        error.value = err.response?.data?.message || err.message || "Não foi possível iniciar sessão.";
    } finally {
        submitting.value = false;
    }
};

const pay = async () => {
    error.value = "";

    if (!payerPhone.value.replace(/\D/g, "") || payerPhone.value.replace(/\D/g, "").length < 9) {
        error.value = "Introduza um número M-Pesa válido com 9 dígitos.";
        return;
    }

    submitting.value = true;

    try {
        const response = await api.post(`/panels/${props.panel}/payments`, {
            payer_phone: payerPhone.value
        });

        payment.value = response.data;
        step.value = "waiting";
        waiting.value = true;

        if (response.data.simulated === false) {
            // Com o gateway real, o acesso só abre depois da confirmação
            // validada. Nunca auto-activamos por tempo decorrido.
            countdown.value = 0;
            startLivePolling();
        } else {
            beginCountdown(response.data.confirm_after_seconds || config.value.confirm_after_seconds || 5);
        }
    } catch (err) {
        error.value = err.response?.data?.message || "Não foi possível iniciar o pagamento M-Pesa.";
    } finally {
        submitting.value = false;
    }
};

const beginCountdown = (seconds) => {
    if (countdownTimer) window.clearInterval(countdownTimer);

    countdown.value = Math.max(1, Number(seconds) || 1);

    countdownTimer = window.setInterval(() => {
        countdown.value -= 1;

        if (countdown.value <= 0) {
            window.clearInterval(countdownTimer);
            countdownTimer = null;
            confirmPayment();
        }
    }, 1000);
};

const confirmPayment = async () => {
    if (!payment.value?.access?.reference) return;

    try {
        await api.post(
            `/panels/${props.panel}/payments/${payment.value.access.reference}/confirm`
        );

        waiting.value = false;
        step.value = "success";
        successMessage.value = "Pagamento confirmado. O seu acesso está liberado.";
        redirectTimer = window.setTimeout(redirectToPanel, 1400);
    } catch (err) {
        const wait = Number(err.response?.data?.wait_seconds || 0);

        if (wait > 0) {
            beginCountdown(wait + 1);
            return;
        }

        waiting.value = false;
        step.value = "payment";
        error.value = err.response?.data?.message || "A confirmação do pagamento ainda não chegou. Tente novamente.";
    }
};

const retryConfirmation = () => {
    if (!payment.value?.access?.reference) return;
    waiting.value = true;
    step.value = "waiting";
    confirmPayment();
};

const checkLiveStatus = async () => {
    try {
        const response = await api.get("/panels/me");
        clientPanels.value = response.data.panels || [];

        if (hasAccess.value) {
            waiting.value = false;
            step.value = "success";
            successMessage.value = "Pagamento confirmado. O seu acesso está liberado.";
            clearTimers();
            redirectTimer = window.setTimeout(redirectToPanel, 1400);
        }
    } catch (err) {
        error.value = err.response?.data?.message || "Ainda não foi possível confirmar o pagamento.";
    }
};

const startLivePolling = () => {
    if (livePolling) window.clearInterval(livePolling);
    livePolling = window.setInterval(checkLiveStatus, 5000);
};

const switchToLogin = () => {
    error.value = "";
    loginMode.value = true;
    step.value = "login";
};

const switchToRegister = () => {
    error.value = "";
    loginMode.value = false;
    step.value = "register";
};

const handleEscape = (event) => {
    if (event.key === "Escape") closeModal();
};

onMounted(async () => {
    document.addEventListener("keydown", handleEscape);
    await load();
});

onBeforeUnmount(() => {
    document.removeEventListener("keydown", handleEscape);
    document.body.style.overflow = "";
    clearTimers();
});
</script>

<template>
    <div class="gate-page">
        <section class="gate-hero">
            <div class="gate-orb gate-orb-one"></div>
            <div class="gate-orb gate-orb-two"></div>

            <div class="container position-relative">
                <div class="row align-items-center g-5">
                    <div class="col-lg-7">
                        <span class="gate-eyebrow">{{ content.eyebrow }}</span>
                        <h1>{{ content.title }}</h1>
                        <p class="gate-lead">{{ content.lead }}</p>

                        <div class="gate-benefits">
                            <span v-for="benefit in content.benefits" :key="benefit">
                                <i class="bi bi-check-circle-fill"></i>
                                {{ benefit }}
                            </span>
                        </div>

                        <div class="gate-actions">
                            <button class="btn btn-light btn-lg gate-cta" type="button" @click="openModal">
                                <i class="bi" :class="content.icon"></i>
                                {{ hasAccess ? "Entrar no painel" : "Começar agora" }}
                            </button>
                            <span class="gate-price">
                                <small>{{ hasSubscriberPrice ? "Preço de subscritor" : "Acesso único" }}</small>
                                <strong>{{ formattedPrice }}</strong>
                                <span v-if="hasSubscriberPrice" class="gate-price-old">{{ formatAmount(standardAmount) }}</span>
                            </span>
                        </div>
                    </div>

                    <div class="col-lg-5">
                        <div class="gate-card">
                            <template v-if="panel === 'scholarships'">
                                <div class="gate-card-head">
                                    <span class="gate-card-icon"><i class="bi bi-award"></i></span>
                                    <div>
                                        <small>ÚLTIMAS BOLSAS</small>
                                        <h2>Oportunidades à sua espera</h2>
                                    </div>
                                </div>

                                <div v-if="highlights.length" class="gate-highlight-list">
                                    <div v-for="item in highlights" :key="item.id" class="gate-highlight">
                                        <strong>{{ item.title }}</strong>
                                        <span>{{ item.provider }} <template v-if="item.location">· {{ item.location }}</template></span>
                                    </div>
                                </div>
                                <p v-else class="gate-empty">As primeiras bolsas serão publicadas em breve.</p>
                            </template>

                            <template v-else>
                                <div class="gate-card-head">
                                    <span class="gate-card-icon"><i class="bi bi-layout-text-window-reverse"></i></span>
                                    <div>
                                        <small>MODELOS DISPONÍVEIS</small>
                                        <h2>Escolha o seu estilo</h2>
                                    </div>
                                </div>

                                <div class="gate-template-grid">
                                    <div v-for="template in ['moderno', 'clássico', 'executivo', 'criativo', 'minimal', 'elegante']" :key="template" class="gate-template" :class="`tpl-${template}`">
                                        <span></span><span></span><span></span>
                                        <small>{{ template }}</small>
                                    </div>
                                </div>
                            </template>

                            <div class="gate-card-foot">
                                <i class="bi bi-shield-check"></i>
                                Pagamento único com M-Pesa. Sem renovações.
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </section>

        <section class="gate-steps container">
            <div class="gate-step">
                <span>01</span>
                <i class="bi bi-person-plus"></i>
                <h3>Crie a sua conta</h3>
                <p>Registe-se uma única vez com os seus dados de estudante.</p>
            </div>
            <div class="gate-step">
                <span>02</span>
                <i class="bi bi-phone"></i>
                <h3>Pague com M-Pesa</h3>
                <p>Receba o pedido no telemóvel e confirme o pagamento.</p>
            </div>
            <div class="gate-step">
                <span>03</span>
                <i class="bi bi-unlock"></i>
                <h3>Aceda ao painel</h3>
                <p>O acesso é liberado automaticamente após a confirmação.</p>
            </div>
        </section>

        <div v-if="loading" class="gate-loading container">
            <span class="spinner-border text-primary"></span>
            <p>A preparar o painel...</p>
        </div>

        <div v-else-if="loadError" class="container pb-5">
            <div class="alert alert-danger">{{ loadError }}</div>
        </div>

        <div v-else-if="panelConfig && !panelConfig.active" class="container pb-5">
            <div class="alert alert-warning mb-0">
                Este painel está temporariamente indisponível. Volte mais tarde.
            </div>
        </div>

        <Teleport to="body">
            <div v-if="modalOpen" class="gate-modal-backdrop" @click.self="closeModal">
                <div class="gate-modal" role="dialog" aria-modal="true" :aria-label="`Acesso a ${content.title}`">
                    <button class="gate-modal-close" type="button" aria-label="Fechar" :disabled="waiting" @click="closeModal">
                        <i class="bi bi-x-lg"></i>
                    </button>

                    <div class="gate-modal-head">
                        <span class="gate-modal-icon"><i class="bi" :class="content.icon"></i></span>
                        <div>
                            <small>{{ content.title }}</small>
                            <h2 v-if="step === 'register'">Crie a sua conta</h2>
                            <h2 v-else-if="step === 'login'">Entrar na conta</h2>
                            <h2 v-else-if="step === 'payment'">Pagamento M-Pesa</h2>
                            <h2 v-else-if="step === 'waiting'">Confirme no telemóvel</h2>
                            <h2 v-else>Acesso liberado</h2>
                        </div>
                    </div>

                    <div v-if="error" class="alert alert-danger py-2 small">{{ error }}</div>

                    <!-- CADASTRO -->
                    <form v-if="step === 'register'" class="gate-form" @submit.prevent="submitRegister">
                        <p class="gate-form-intro">
                            Preencha os dados para criar a conta de estudante. É rápido e gratuito.
                        </p>

                        <div class="gate-form-grid">
                            <div class="gate-field full">
                                <label>Nome completo *</label>
                                <input v-model="registerForm.name" class="form-control" type="text" autocomplete="name" placeholder="Seu nome completo">
                            </div>
                            <div class="gate-field">
                                <label>Email *</label>
                                <input v-model="registerForm.email" class="form-control" type="email" autocomplete="email" placeholder="seuemail@gmail.com">
                            </div>
                            <div class="gate-field">
                                <label>Telefone *</label>
                                <input v-model="registerForm.phone" class="form-control" type="tel" autocomplete="tel" placeholder="84 123 4567">
                            </div>
                            <div class="gate-field">
                                <label>Morada *</label>
                                <input v-model="registerForm.address" class="form-control" type="text" placeholder="Cidade / Bairro">
                            </div>
                            <div class="gate-field">
                                <label>Profissão <span>(opcional)</span></label>
                                <input v-model="registerForm.profession" class="form-control" type="text" placeholder="Estudante, técnico...">
                            </div>
                            <div class="gate-field">
                                <label>Password *</label>
                                <input v-model="registerForm.password" class="form-control" type="password" autocomplete="new-password" placeholder="Mínimo 6 caracteres">
                            </div>
                            <div class="gate-field">
                                <label>Confirmar password *</label>
                                <input v-model="registerForm.password_confirmation" class="form-control" type="password" autocomplete="new-password" placeholder="Repita a password">
                            </div>
                        </div>

                        <button class="btn gate-submit" type="submit" :disabled="submitting">
                            <span v-if="submitting" class="spinner-border spinner-border-sm me-2"></span>
                            <i v-else class="bi bi-arrow-right-circle me-2"></i>
                            Criar conta e continuar
                        </button>

                        <p class="gate-switch">
                            Já tem conta?
                            <button type="button" @click="switchToLogin">Entrar</button>
                        </p>
                    </form>

                    <!-- LOGIN -->
                    <form v-else-if="step === 'login'" class="gate-form" @submit.prevent="submitLogin">
                        <p class="gate-form-intro">Entre para continuar o pagamento e abrir o painel.</p>

                        <div class="gate-field">
                            <label>Email</label>
                            <input v-model="loginForm.email" class="form-control" type="email" autocomplete="email" placeholder="seuemail@gmail.com">
                        </div>
                        <div class="gate-field">
                            <label>Password</label>
                            <input v-model="loginForm.password" class="form-control" type="password" autocomplete="current-password" placeholder="A sua password">
                        </div>

                        <button class="btn gate-submit" type="submit" :disabled="submitting">
                            <span v-if="submitting" class="spinner-border spinner-border-sm me-2"></span>
                            <i v-else class="bi bi-box-arrow-in-right me-2"></i>
                            Entrar e continuar
                        </button>

                        <p class="gate-switch">
                            Ainda não tem conta?
                            <button type="button" @click="switchToRegister">Criar conta</button>
                        </p>
                    </form>

                    <!-- PAGAMENTO -->
                    <div v-else-if="step === 'payment'" class="gate-form">
                        <div class="gate-summary">
                            <div>
                                <small>{{ hasSubscriberPrice ? "Preço de subscritor" : "A pagar" }}</small>
                                <strong>{{ formattedPrice }}</strong>
                                <span v-if="hasSubscriberPrice" class="summary-old">{{ formatAmount(standardAmount) }}</span>
                            </div>
                            <div class="text-end">
                                <small>Acesso</small>
                                <strong>{{ content.title }}</strong>
                            </div>
                        </div>

                        <div v-if="hasSubscriberPrice" class="gate-subscriber-note">
                            <i class="bi bi-stars"></i>
                            <span>
                                <strong>Benefício de subscritor.</strong>
                                Como já paga a subscrição mensal de estudo, a bolsa custa apenas {{ formattedPrice }} em vez de {{ formatAmount(standardAmount) }}.
                            </span>
                        </div>

                        <div v-if="simulated" class="gate-simulation-note">
                            <i class="bi bi-info-circle"></i>
                            <span>
                                <strong>Modo de teste.</strong>
                                A API M-Pesa real ainda não está ligada. O pedido é simulado e o acesso abre automaticamente após alguns segundos.
                            </span>
                        </div>

                        <div class="gate-field">
                            <label>Número M-Pesa</label>
                            <div class="input-group">
                                <span class="input-group-text">+258</span>
                                <input v-model="payerPhone" class="form-control" type="tel" inputmode="numeric" maxlength="16" placeholder="84 123 4567">
                            </div>
                            <small class="gate-hint">O pedido de pagamento é enviado para este número.</small>
                        </div>

                        <button class="btn gate-submit mpesa" type="button" :disabled="submitting" @click="pay">
                            <span v-if="submitting" class="spinner-border spinner-border-sm me-2"></span>
                            <span v-else class="mpesa-mark">M</span>
                            Pagar com M-Pesa
                        </button>

                        <p class="gate-secure">
                            <i class="bi bi-lock-fill"></i>
                            Nunca introduza o seu PIN nesta página. A confirmação é feita na sua carteira M-Pesa.
                        </p>
                    </div>

                    <!-- A AGUARDAR -->
                    <div v-else-if="step === 'waiting'" class="gate-waiting">
                        <div class="gate-phone">
                            <div class="gate-phone-screen">
                                <span class="mpesa-mark">M</span>
                                <strong>Notificação enviada</strong>
                                <small>{{ payment?.access?.payer_phone }}</small>
                            </div>
                            <span class="gate-phone-ring"></span>
                        </div>

                        <h3>Aguardar confirmação</h3>
                        <p>{{ payment?.message }}</p>

                        <template v-if="simulated">
                            <div class="gate-progress">
                                <span :style="{ width: `${waitingProgress}%` }"></span>
                            </div>

                            <div class="gate-countdown">{{ Math.max(countdown, 0) }}s</div>
                        </template>

                        <p v-else class="gate-live-note">
                            A aguardar a confirmação do gateway M-Pesa. O acesso abre automaticamente assim que o pagamento for validado.
                        </p>

                        <small class="text-muted">Referência: {{ payment?.access?.reference }}</small>

                        <button
                            class="btn gate-submit mt-3"
                            type="button"
                            :disabled="simulated && countdown > 0"
                            @click="simulated ? retryConfirmation() : checkLiveStatus()"
                        >
                            {{ simulated ? "Já confirmei no telemóvel" : "Verificar estado" }}
                        </button>
                    </div>

                    <!-- SUCESSO -->
                    <div v-else class="gate-success">
                        <span class="gate-success-icon"><i class="bi bi-check-lg"></i></span>
                        <h3>Acesso liberado</h3>
                        <p>{{ successMessage }}</p>
                        <p class="text-muted small">A abrir o seu painel...</p>
                    </div>
                </div>
            </div>
        </Teleport>
    </div>
</template>

<style scoped>
.gate-page {
    background: #f6f9fb;
    min-height: 70vh;
    padding-bottom: 70px;
}

.gate-hero {
    position: relative;
    overflow: hidden;
    padding: 70px 0 80px;
    color: #fff;
    background:
        radial-gradient(circle at 82% 18%, rgba(49, 156, 142, 0.4), transparent 42%),
        linear-gradient(130deg, #102c45 0%, #1c4a66 48%, #2d607e 100%);
}

.gate-orb {
    position: absolute;
    border-radius: 50%;
    border: 1px solid rgba(255, 255, 255, 0.16);
}

.gate-orb-one {
    width: 420px;
    height: 420px;
    right: -120px;
    top: -150px;
}

.gate-orb-two {
    width: 260px;
    height: 260px;
    left: -100px;
    bottom: -130px;
    background: rgba(49, 156, 142, 0.18);
}

.gate-eyebrow {
    display: inline-block;
    margin-bottom: 14px;
    font-size: 0.72rem;
    font-weight: 800;
    letter-spacing: 1.8px;
    color: #8fd8cf;
}

.gate-hero h1 {
    margin-bottom: 16px;
    font-size: clamp(2.3rem, 4.2vw, 3.7rem);
    font-weight: 800;
    letter-spacing: -1px;
}

.gate-lead {
    max-width: 620px;
    margin-bottom: 24px;
    color: #d8e7f1;
    font-size: 1.04rem;
    line-height: 1.7;
}

.gate-benefits {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px 18px;
    max-width: 620px;
    margin-bottom: 30px;
}

.gate-benefits span {
    display: flex;
    gap: 8px;
    align-items: flex-start;
    color: #e3eef6;
    font-size: 0.86rem;
}

.gate-benefits i {
    color: #7fe0d2;
    margin-top: 2px;
}

.gate-actions {
    display: flex;
    align-items: center;
    gap: 20px;
    flex-wrap: wrap;
}

.gate-cta {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    padding: 13px 24px;
    border-radius: 12px;
    color: #173653;
    font-weight: 750;
}

.gate-price {
    display: flex;
    flex-direction: column;
    line-height: 1.2;
}

.gate-price small {
    color: #a8c6d8;
    font-size: 0.7rem;
    text-transform: uppercase;
    letter-spacing: 1px;
}

.gate-price strong {
    font-size: 1.5rem;
    font-weight: 800;
}

.gate-price-old {
    color: #a8c6d8;
    font-size: 0.8rem;
    text-decoration: line-through;
}

.gate-subscriber-note {
    display: flex;
    gap: 9px;
    align-items: flex-start;
    margin-bottom: 15px;
    padding: 11px 13px;
    border: 1px solid #c7e6df;
    border-radius: 11px;
    color: #1d5f57;
    background: #eefaf7;
    font-size: 0.76rem;
    line-height: 1.5;
}

.summary-old {
    display: block;
    color: #9aabb8;
    font-size: 0.7rem;
    text-decoration: line-through;
}

.gate-card {
    padding: 28px;
    border-radius: 22px;
    color: #243b4d;
    background: rgba(255, 255, 255, 0.98);
    box-shadow: 0 28px 60px rgba(6, 28, 45, 0.3);
}

.gate-card-head {
    display: flex;
    gap: 14px;
    align-items: center;
    margin-bottom: 20px;
}

.gate-card-icon {
    display: grid;
    width: 48px;
    height: 48px;
    place-items: center;
    border-radius: 14px;
    color: #fff;
    background: linear-gradient(135deg, #319c8e, #2d607e);
    font-size: 1.2rem;
}

.gate-card-head small {
    color: #8a9dae;
    font-size: 0.64rem;
    font-weight: 800;
    letter-spacing: 1.2px;
}

.gate-card-head h2 {
    margin: 2px 0 0;
    font-size: 1.04rem;
    font-weight: 750;
}

.gate-highlight-list {
    display: flex;
    flex-direction: column;
    gap: 10px;
}

.gate-highlight {
    padding: 12px 14px;
    border: 1px solid #e5eef4;
    border-radius: 12px;
    background: #f8fbfd;
}

.gate-highlight strong,
.gate-highlight span {
    display: block;
}

.gate-highlight strong {
    font-size: 0.84rem;
}

.gate-highlight span {
    color: #6c8294;
    font-size: 0.72rem;
}

.gate-empty {
    color: #6c8294;
    font-size: 0.84rem;
}

.gate-template-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 10px;
}

.gate-template {
    padding: 10px;
    border: 1px solid #e5eef4;
    border-radius: 10px;
    background: #fff;
}

.gate-template span {
    display: block;
    height: 4px;
    margin-bottom: 4px;
    border-radius: 4px;
    background: #d8e5ee;
}

.gate-template span:nth-child(1) { width: 60%; height: 7px; background: #2d607e; }
.gate-template span:nth-child(2) { width: 90%; }
.gate-template span:nth-child(3) { width: 75%; }
.gate-template small {
    display: block;
    margin-top: 6px;
    color: #7a8f9f;
    font-size: 0.58rem;
    text-transform: capitalize;
}

.gate-template.tpl-criativo span:nth-child(1) { background: #e86a5c; }
.gate-template.tpl-executivo span:nth-child(1) { background: #17202a; }
.gate-template.tpl-elegante span:nth-child(1) { background: #b08d57; }
.gate-template.tpl-minimal span:nth-child(1) { background: #b9c6cf; }

.gate-card-foot {
    display: flex;
    gap: 8px;
    align-items: center;
    margin-top: 20px;
    padding-top: 16px;
    border-top: 1px solid #edf2f6;
    color: #6c8294;
    font-size: 0.72rem;
}

.gate-card-foot i {
    color: #319c8e;
}

.gate-steps {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 18px;
    margin-top: -34px;
    position: relative;
    z-index: 2;
}

.gate-step {
    position: relative;
    padding: 24px;
    border: 1px solid #e6edf2;
    border-radius: 16px;
    background: #fff;
    box-shadow: 0 12px 30px rgba(23, 54, 83, 0.07);
}

.gate-step > span {
    position: absolute;
    top: 16px;
    right: 18px;
    color: #dbe6ee;
    font-size: 1.3rem;
    font-weight: 800;
}

.gate-step > i {
    display: block;
    margin-bottom: 10px;
    color: #319c8e;
    font-size: 1.5rem;
}

.gate-step h3 {
    margin-bottom: 4px;
    font-size: 0.95rem;
    font-weight: 750;
}

.gate-step p {
    margin: 0;
    color: #6c8294;
    font-size: 0.8rem;
    line-height: 1.5;
}

.gate-loading {
    padding: 50px 0;
    text-align: center;
}

.gate-loading p {
    margin-top: 10px;
    color: #6c8294;
}

/* ================= MODAL ================= */

.gate-modal-backdrop {
    position: fixed;
    inset: 0;
    z-index: 3000;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 20px;
    background: rgba(7, 24, 40, 0.62);
    backdrop-filter: blur(5px);
    overflow-y: auto;
}

.gate-modal {
    position: relative;
    width: 100%;
    max-width: 620px;
    max-height: calc(100vh - 40px);
    overflow-y: auto;
    padding: 30px;
    border-radius: 22px;
    background: #fff;
    box-shadow: 0 30px 80px rgba(7, 24, 40, 0.35);
    animation: gate-pop 0.22s ease-out;
}

@keyframes gate-pop {
    from { opacity: 0; transform: translateY(12px) scale(0.985); }
    to { opacity: 1; transform: none; }
}

.gate-modal-close {
    position: absolute;
    top: 16px;
    right: 16px;
    display: grid;
    width: 34px;
    height: 34px;
    place-items: center;
    border: 0;
    border-radius: 50%;
    color: #5b7285;
    background: #f1f5f8;
}

.gate-modal-close:disabled {
    opacity: 0.45;
}

.gate-modal-head {
    display: flex;
    gap: 13px;
    align-items: center;
    margin-bottom: 18px;
    padding-right: 34px;
}

.gate-modal-icon {
    display: grid;
    width: 46px;
    height: 46px;
    flex: 0 0 auto;
    place-items: center;
    border-radius: 14px;
    color: #fff;
    background: linear-gradient(135deg, #2d607e, #319c8e);
    font-size: 1.1rem;
}

.gate-modal-head small {
    display: block;
    color: #8a9dae;
    font-size: 0.64rem;
    font-weight: 800;
    letter-spacing: 1.1px;
    text-transform: uppercase;
}

.gate-modal-head h2 {
    margin: 2px 0 0;
    font-size: 1.35rem;
    font-weight: 780;
}

.gate-form-intro {
    margin-bottom: 16px;
    color: #6c8294;
    font-size: 0.84rem;
}

.gate-form-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
}

.gate-field {
    margin-bottom: 13px;
}

.gate-field.full {
    grid-column: 1 / -1;
}

.gate-field label {
    display: block;
    margin-bottom: 5px;
    color: #3c5669;
    font-size: 0.74rem;
    font-weight: 700;
}

.gate-field label span {
    color: #9aabb8;
    font-weight: 500;
}

.gate-field .form-control,
.gate-field .input-group-text {
    min-height: 42px;
    border-color: #dbe5ec;
    font-size: 0.84rem;
}

.gate-field .form-control:focus {
    border-color: #319c8e;
    box-shadow: 0 0 0 3px rgba(49, 156, 142, 0.12);
}

.gate-hint {
    display: block;
    margin-top: 4px;
    color: #8a9dae;
    font-size: 0.68rem;
}

.gate-submit {
    display: flex;
    width: 100%;
    align-items: center;
    justify-content: center;
    margin-top: 8px;
    padding: 11px 18px;
    border: 0;
    border-radius: 11px;
    color: #fff;
    background: linear-gradient(120deg, #2d607e, #22506a);
    font-size: 0.88rem;
    font-weight: 750;
}

.gate-submit:hover {
    color: #fff;
    filter: brightness(1.05);
}

.gate-submit.mpesa {
    gap: 9px;
    background: #e32227;
}

.mpesa-mark {
    display: inline-grid;
    width: 24px;
    height: 24px;
    place-items: center;
    border-radius: 7px;
    color: #e32227;
    background: #fff;
    font-weight: 900;
}

.gate-switch {
    margin: 14px 0 0;
    text-align: center;
    color: #6c8294;
    font-size: 0.78rem;
}

.gate-switch button {
    border: 0;
    padding: 0;
    color: #2d607e;
    background: transparent;
    font-weight: 750;
}

.gate-summary {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 16px;
    padding: 14px 16px;
    border-radius: 13px;
    color: #29445d;
    background: #eef6fa;
}

.gate-summary small {
    display: block;
    color: #7a8f9f;
    font-size: 0.64rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.7px;
}

.gate-summary strong {
    font-size: 1rem;
}

.gate-simulation-note {
    display: flex;
    gap: 9px;
    align-items: flex-start;
    margin-bottom: 15px;
    padding: 11px 13px;
    border: 1px solid #f3dfb5;
    border-radius: 11px;
    color: #7a5a1a;
    background: #fffaf0;
    font-size: 0.76rem;
    line-height: 1.5;
}

.gate-simulation-note i {
    margin-top: 2px;
}

.gate-secure {
    margin: 12px 0 0;
    color: #7a8f9f;
    font-size: 0.7rem;
    text-align: center;
}

.gate-secure i {
    margin-right: 4px;
    color: #319c8e;
}

.gate-waiting {
    padding: 8px 0 0;
    text-align: center;
}

.gate-phone {
    position: relative;
    display: grid;
    width: 108px;
    height: 108px;
    margin: 0 auto 16px;
    place-items: center;
    border-radius: 30px;
    background: #fff1f1;
}

.gate-phone-screen {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    padding: 12px;
    border-radius: 18px;
    color: #fff;
    background: #e32227;
    font-size: 0.5rem;
}

.gate-phone-screen strong {
    font-size: 0.55rem;
}

.gate-phone-ring {
    position: absolute;
    inset: 0;
    border: 2px solid rgba(227, 34, 39, 0.3);
    border-radius: 30px;
    animation: gate-ring 1.6s infinite;
}

@keyframes gate-ring {
    0% { transform: scale(1); opacity: 0.8; }
    100% { transform: scale(1.28); opacity: 0; }
}

.gate-waiting h3 {
    margin-bottom: 4px;
    font-size: 1.05rem;
    font-weight: 750;
}

.gate-waiting p {
    max-width: 430px;
    margin: 0 auto 16px;
    color: #6c8294;
    font-size: 0.8rem;
}

.gate-progress {
    height: 7px;
    overflow: hidden;
    border-radius: 999px;
    background: #edf2f6;
}

.gate-progress span {
    display: block;
    height: 100%;
    border-radius: 999px;
    background: linear-gradient(90deg, #319c8e, #2d607e);
    transition: width 1s linear;
}

.gate-countdown {
    margin: 10px 0 2px;
    color: #2d607e;
    font-size: 1.6rem;
    font-weight: 800;
}

.gate-live-note {
    margin: 12px auto 10px;
    padding: 10px 12px;
    border-radius: 10px;
    color: #7a5a1a;
    background: #fffaf0;
    font-size: 0.76rem;
    line-height: 1.5;
}

.gate-waiting .gate-submit {
    max-width: 320px;
    margin-right: auto;
    margin-left: auto;
}

.gate-success {
    padding: 14px 0 6px;
    text-align: center;
}

.gate-success-icon {
    display: grid;
    width: 72px;
    height: 72px;
    margin: 0 auto 14px;
    place-items: center;
    border-radius: 50%;
    color: #fff;
    background: #319c8e;
    font-size: 1.8rem;
}

.gate-success h3 {
    font-size: 1.15rem;
    font-weight: 780;
}

.gate-success p {
    color: #6c8294;
    font-size: 0.86rem;
}

@media (max-width: 991px) {
    .gate-hero {
        padding: 50px 0 70px;
    }

    .gate-steps {
        grid-template-columns: 1fr;
        margin-top: -24px;
    }

    .gate-benefits {
        grid-template-columns: 1fr;
    }
}

@media (max-width: 575px) {
    .gate-modal {
        padding: 22px 18px;
        border-radius: 18px;
    }

    .gate-form-grid {
        grid-template-columns: 1fr;
    }

    .gate-template-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .gate-actions {
        align-items: flex-start;
        flex-direction: column;
    }
}
</style>
