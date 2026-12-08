<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useClientAuthStore } from "../../stores/clientAuthStore.js";
import api from "../../services/api.js";
import logoAdmissao from "../../assets/logo-admissao.jpeg";

const router = useRouter();
const route = useRoute();
const authStore = useClientAuthStore();

const error = ref("");
const success = ref("");

const inviteToken = ref("");
const referralNotice = ref("");

// "form" -> preencher dados; "code" -> confirmar o código.
const step = ref("form");

// Confirmação por código (email, SMS ou WhatsApp) temporariamente
// desactivada: os serviços ainda não estão activos no provedor. O
// servidor cria a conta já confirmada e o aluno segue para a escolha
// da subscrição. Voltar a true (e REGISTER_OTP_ENABLED=true no
// backend) quando os envios estiverem prontos.
const OTP_ENABLED = false;

// Canal por onde o aluno quer receber o código (SMS por omissão).
const channel = ref("sms");

const pending = ref(null);
const code = ref("");
const resendLeft = ref(0);

// Validade do código: 10 minutos. Depois disso o código é
// cancelado e só um novo pedido permite confirmar a conta.
const expiresLeft = ref(0);
const codeExpired = ref(false);

let resendTimer = null;
let expiryTimer = null;

const form = reactive({
    name: "",
    address: "",
    phone: "",
    whatsapp: "",
    email: "",
    password: "",
    password_confirmation: ""
});

const clearResendTimer = () => {
    if (resendTimer) {
        window.clearInterval(resendTimer);
        resendTimer = null;
    }
};

const startResendCountdown = (seconds) => {
    clearResendTimer();
    resendLeft.value = Math.max(0, Number(seconds) || 0);

    resendTimer = window.setInterval(() => {
        resendLeft.value -= 1;

        if (resendLeft.value <= 0) {
            clearResendTimer();
        }
    }, 1000);
};

const clearExpiryTimer = () => {
    if (expiryTimer) {
        window.clearInterval(expiryTimer);
        expiryTimer = null;
    }
};

const startExpiryCountdown = (seconds) => {
    clearExpiryTimer();
    codeExpired.value = false;
    expiresLeft.value = Math.max(0, Number(seconds) || 0);

    expiryTimer = window.setInterval(() => {
        expiresLeft.value -= 1;

        if (expiresLeft.value <= 0) {
            expiresLeft.value = 0;
            codeExpired.value = true;
            clearExpiryTimer();
        }
    }, 1000);
};

const formattedExpiry = computed(() => {
    const minutes = Math.floor(expiresLeft.value / 60);
    const seconds = expiresLeft.value % 60;

    return `${minutes}:${String(seconds).padStart(2, "0")}`;
});

onMounted(async () => {
    const token =
        typeof route.query.ref === "string"
            ? route.query.ref
            : "";

    if (!token) {
        return;
    }

    try {
        const response = await api.get(
            `/client-auth/recommendations/invite/${encodeURIComponent(token)}`
        );

        inviteToken.value = token;

        form.name = response.data?.name || form.name;
        form.email = response.data?.email || form.email;

        referralNotice.value = response.data?.referrer_name
            ? `Convidado por ${response.data.referrer_name}. Complete o cadastro para aceitar o convite.`
            : "Complete o cadastro para aceitar o convite.";
    } catch {
        inviteToken.value = "";
    }
});

onBeforeUnmount(() => {
    clearResendTimer();
    clearExpiryTimer();
});

const submitRegister = async () => {
    error.value = "";
    success.value = "";

    if (
        !form.name ||
        !form.address ||
        !form.phone ||
        !form.email ||
        !form.password
    ) {
        error.value = "Preencha todos os campos obrigatórios.";
        return;
    }

    if (form.password.length < 6) {
        error.value = "A password deve ter pelo menos 6 caracteres.";
        return;
    }

    if (form.password !== form.password_confirmation) {
        error.value = "As passwords não coincidem.";
        return;
    }

    if (OTP_ENABLED && channel.value === "whatsapp" && !form.whatsapp.trim()) {
        error.value =
            "Indique o número de WhatsApp que vai receber o código.";
        return;
    }

    try {
        const response = await authStore.register({
            name: form.name,
            address: form.address,
            phone: form.phone,
            whatsapp_phone:
                OTP_ENABLED && channel.value === "whatsapp"
                    ? form.whatsapp.trim()
                    : undefined,
            email: form.email,
            password: form.password,
            channel: OTP_ENABLED ? channel.value : undefined,
            referral: inviteToken.value || undefined
        });

        // Confirmação automática: o servidor devolve a sessão já criada
        // e o aluno segue para o painel, que pede a subscrição.
        if (response?.token) {
            success.value =
                response.message || "Cadastro confirmado com sucesso!";
            router.push({ name: "ClientDashboard" });
            return;
        }

        pending.value = response;
        step.value = "code";
        code.value = "";
        success.value = response?.message || "Código enviado.";
        startResendCountdown(response?.resend_in || 30);
        startExpiryCountdown(response?.expires_in || 600);
    } catch (err) {
        error.value =
            err.response?.data?.message ||
            "Erro ao criar a conta.";
    }
};

const verifyCode = async () => {
    error.value = "";
    success.value = "";

    if (codeExpired.value) {
        error.value = "O código expirou. Peça um novo código.";
        return;
    }

    if (!/^\d{6}$/.test(code.value.trim())) {
        error.value = "Introduza o código de 6 dígitos.";
        return;
    }

    try {
        await authStore.verifyRegistration({
            identifier: channel.value === "email" ? form.email : form.phone,
            code: code.value.trim(),
            referral: inviteToken.value || undefined
        });

        success.value = "Cadastro confirmado com sucesso!";
        clearResendTimer();
        clearExpiryTimer();

        setTimeout(() => {
            router.push({ name: "ClientDashboard" });
        }, 700);
    } catch (err) {
        error.value =
            err.response?.data?.message ||
            "Não foi possível confirmar o código.";
    }
};

const resendCode = async () => {
    if (resendLeft.value > 0) {
        return;
    }

    error.value = "";
    success.value = "";

    try {
        const response = await authStore.resendRegistration({
            identifier: channel.value === "email" ? form.email : form.phone,
            channel: channel.value
        });

        pending.value = { ...pending.value, ...response };
        success.value = response?.message || "Novo código enviado.";
        code.value = "";
        startResendCountdown(response?.resend_in || 30);
        startExpiryCountdown(response?.expires_in || 600);
    } catch (err) {
        error.value =
            err.response?.data?.message ||
            "Não foi possível enviar um novo código.";
    }
};
</script>


<template>
    <div class="auth-page">
        <div class="auth-wrapper">
            <div class="brand text-center mb-4">
                <img :src="logoAdmissao" alt="Admissão MZ — Preparação para o seu futuro" class="register-brand-logo">

                <p>
                    Crie a sua conta de estudante
                </p>
            </div>


            <div class="auth-card">
                <h2>
                    {{ step === "form" ? "Criar conta" : "Confirmar cadastro" }}
                </h2>

                <p class="mb-4">
                    {{ step === "form"
                        ? "Preencha os seus dados para começar."
                        : "Introduza o código de 6 dígitos que enviámos para confirmar a conta." }}
                </p>


                <!-- CONVITE DE RECOMENDAÇÃO -->

                <div v-if="referralNotice" class="alert alert-info py-2">
                    {{ referralNotice }}
                </div>


                <!-- ERROR -->

                <div v-if="error" class="alert alert-danger">
                    {{ error }}
                </div>


                <!-- SUCCESS -->

                <div v-if="success" class="alert alert-success">
                    {{ success }}
                </div>


                <!-- PASSO 1: DADOS -->

                <form v-if="step === 'form'" @submit.prevent="submitRegister">

                    <div class="mb-3">
                        <label class="form-label">Nome completo *</label>
                        <input v-model="form.name" type="text" class="form-control" placeholder="Seu nome completo">
                    </div>

                    <div class="mb-3">
                        <label class="form-label">Morada *</label>
                        <input v-model="form.address" type="text" class="form-control" placeholder="Cidade / Bairro">
                    </div>

                    <div class="mb-3">
                        <label class="form-label">Telefone *</label>
                        <input v-model="form.phone" type="tel" class="form-control" placeholder="+258 84...">
                    </div>

                    <div class="mb-3">
                        <label class="form-label">Email *</label>
                        <input v-model="form.email" type="email" class="form-control" placeholder="seuemail@gmail.com">
                    </div>


                    <!-- CANAL DO CÓDIGO (oculto enquanto o OTP está desactivado) -->

                    <div v-if="OTP_ENABLED" class="mb-3">
                        <label class="form-label">Como quer receber o código de confirmação? *</label>
                        <div class="channel-grid">
                            <button
                                type="button"
                                class="channel-option"
                                :class="{ active: channel === 'email' }"
                                @click="channel = 'email'"
                            >
                                <i class="bi bi-envelope-fill"></i>
                                <span>
                                    <strong>Email</strong>
                                    <small>{{ form.email || "seu email" }}</small>
                                </span>
                                <i class="bi" :class="channel === 'email' ? 'bi-check-circle-fill' : 'bi-circle'"></i>
                            </button>

                            <button
                                type="button"
                                class="channel-option"
                                :class="{ active: channel === 'sms' }"
                                @click="channel = 'sms'"
                            >
                                <i class="bi bi-phone-fill"></i>
                                <span>
                                    <strong>SMS</strong>
                                    <small>{{ form.phone || "seu telemóvel" }}</small>
                                </span>
                                <i class="bi" :class="channel === 'sms' ? 'bi-check-circle-fill' : 'bi-circle'"></i>
                            </button>

                            <button
                                type="button"
                                class="channel-option"
                                :class="{ active: channel === 'whatsapp' }"
                                @click="channel = 'whatsapp'"
                            >
                                <i class="bi bi-whatsapp"></i>
                                <span>
                                    <strong>WhatsApp</strong>
                                    <small>{{ form.whatsapp || form.phone || "seu WhatsApp" }}</small>
                                </span>
                                <i class="bi" :class="channel === 'whatsapp' ? 'bi-check-circle-fill' : 'bi-circle'"></i>
                            </button>
                        </div>
                    </div>

                    <div v-if="OTP_ENABLED && channel === 'whatsapp'" class="mb-3">
                        <label class="form-label">Número de WhatsApp *</label>
                        <input
                            v-model="form.whatsapp"
                            type="tel"
                            class="form-control"
                            placeholder="+258 84..."
                        >
                        <div class="form-text">
                            Pode indicar um número diferente do telefone da conta. O código é enviado por WhatsApp para este contacto.
                        </div>
                    </div>

                    <div class="mb-3">
                        <label class="form-label">Password *</label>
                        <input v-model="form.password" type="password" class="form-control" placeholder="Mínimo 6 caracteres">
                    </div>

                    <div class="mb-4">
                        <label class="form-label">Confirmar password *</label>
                        <input v-model="form.password_confirmation" type="password" class="form-control" placeholder="Repita a password">
                    </div>

                    <button type="submit" class="btn btn-primary btn-sm w-100" :disabled="authStore.loading">
                        <span v-if="authStore.loading">{{ OTP_ENABLED ? "A enviar código..." : "A criar conta..." }}</span>
                        <span v-else>Continuar</span>
                    </button>

                </form>


                <!-- PASSO 2: CÓDIGO -->

                <form v-else @submit.prevent="verifyCode">

                    <p class="channel-hint">
                        <i class="bi" :class="channel === 'email' ? 'bi-envelope-check' : channel === 'whatsapp' ? 'bi-whatsapp' : 'bi-chat-dots'"></i>
                        Código enviado para <strong>{{ pending?.target || form.email }}</strong>.
                    </p>

                    <p v-if="!codeExpired" class="channel-hint">
                        <i class="bi bi-clock"></i>
                        O código é válido por <strong>{{ formattedExpiry }}</strong>. Depois disso fica
                        cancelado e terá de pedir um novo.
                    </p>

                    <div v-else class="alert alert-warning py-2 small">
                        O código expirou e foi cancelado. Peça um novo código para confirmar a conta.
                    </div>

                    <div class="mb-4">
                        <label class="form-label">Código de confirmação *</label>
                        <input
                            v-model="code"
                            type="text"
                            class="form-control code-input"
                            inputmode="numeric"
                            maxlength="6"
                            placeholder="000000"
                            autocomplete="one-time-code"
                            :disabled="codeExpired"
                        >
                    </div>

                    <button type="submit" class="btn btn-primary btn-sm w-100" :disabled="authStore.loading || codeExpired">
                        <span v-if="authStore.loading">A confirmar...</span>
                        <span v-else>Confirmar cadastro</span>
                    </button>

                    <div class="resend-row">
                        <button
                            type="button"
                            class="btn btn-link btn-sm"
                            :disabled="resendLeft > 0 || authStore.loading"
                            @click="resendCode"
                        >
                            {{ resendLeft > 0 ? `Reenviar em ${resendLeft}s` : "Reenviar código" }}
                        </button>
                    </div>

                </form>


                <div class="register-link">
                    <span>Já possui uma conta?</span>
                    <router-link :to="{ name: 'ClientLogin' }">
                        Entrar
                    </router-link>
                </div>
            </div>
        </div>
    </div>
</template>


<style scoped>

.auth-page {
    min-height: 100vh;

    display: flex;
    align-items: center;
    justify-content: center;

    padding: 30px;

    background:
        linear-gradient(
            135deg,
            #f4f7fb,
            #eaf4f8
        );
}

.auth-wrapper {
    width: 100%;
    max-width: 550px;
}

.brand h1 {
    font-size: 30px;
    font-weight: 800;
    margin-bottom: 5px;
}

.register-brand-logo { width: 155px; height: 82px; object-fit: contain; }

.brand p {
    color: #6c757d;
    margin: 0;
}

.auth-card {
    background: #fff;

    border-radius: 20px;

    padding: 35px;

    box-shadow:
        0 20px 50px
        rgba(0, 0, 0, 0.08);
}

.auth-card h2 {
    font-weight: 700;
}

.auth-card p {
    color: #6c757d;
}

.channel-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 10px;
}

.channel-option {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 11px 12px;
    border: 1px solid #dbe6ee;
    border-radius: 12px;
    background: #fbfdff;
    text-align: left;
    transition: .18s ease;
}

.channel-option.active {
    border-color: #1682b7;
    background: #f1f9fd;
    box-shadow: 0 0 0 2px rgba(22, 130, 183, .12);
}

.channel-option > i:first-child {
    color: #1682b7;
    font-size: 1.05rem;
}

.channel-option > i:last-child {
    margin-left: auto;
    color: #1682b7;
}

.channel-option span {
    display: flex;
    flex-direction: column;
    min-width: 0;
}

.channel-option strong {
    font-size: .82rem;
    color: #173653;
}

.channel-option small {
    font-size: .68rem;
    color: #7a8f9f;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.channel-hint {
    font-size: .84rem;
    color: #3d5567;
}

.code-input {
    font-size: 1.45rem;
    font-weight: 800;
    letter-spacing: 10px;
    text-align: center;
}

.resend-row {
    margin-top: 8px;
    text-align: center;
}

.resend-row .btn-link {
    font-size: .78rem;
    text-decoration: none;
}

.register-link {
    text-align: center;
    margin-top: 25px;
    color: #6c757d;
}

.register-link a {
    margin-left: 5px;
    font-weight: 600;
    text-decoration: none;
}

@media (max-width: 480px) {
    .channel-grid { grid-template-columns: 1fr; }
}

</style>
