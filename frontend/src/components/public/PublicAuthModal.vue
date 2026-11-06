<script setup>
import { onBeforeUnmount, reactive, ref, watch } from "vue";
import { useClientAuthStore } from "../../stores/clientAuthStore.js";

const props = defineProps({
    open: { type: Boolean, default: false },
    title: { type: String, default: "Crie a sua conta para continuar" },
    message: {
        type: String,
        default: "O acesso às disciplinas, exames e materiais é reservado a estudantes registados."
    }
});

const emit = defineEmits(["close", "authenticated"]);

const authStore = useClientAuthStore();
const mode = ref("register");
const error = ref("");
const submitting = ref(false);

const registerForm = reactive({
    name: "",
    address: "",
    phone: "",
    email: "",
    password: ""
});

const loginForm = reactive({
    identifier: "",
    password: ""
});

const reset = () => {
    error.value = "";
    mode.value = "register";
    Object.assign(registerForm, { name: "", address: "", phone: "", email: "", password: "" });
    Object.assign(loginForm, { identifier: "", password: "" });
};

watch(() => props.open, (open) => {
    document.body.style.overflow = open ? "hidden" : "";
    if (open) reset();
});

const close = () => {
    if (submitting.value) return;
    document.body.style.overflow = "";
    emit("close");
};

const register = async () => {
    error.value = "";

    if (!registerForm.name.trim() || !registerForm.address.trim() || !registerForm.phone.trim() || !registerForm.email.trim() || !registerForm.password) {
        error.value = "Preencha todos os campos obrigatórios.";
        return;
    }
    if (registerForm.password.length < 6) {
        error.value = "A password deve ter pelo menos 6 caracteres.";
        return;
    }

    submitting.value = true;

    try {
        await authStore.register({
            name: registerForm.name.trim(),
            address: registerForm.address.trim(),
            phone: registerForm.phone.trim(),
            email: registerForm.email.trim(),
            password: registerForm.password
        });
        await authStore.login(registerForm.email.trim(), registerForm.password);
        document.body.style.overflow = "";
        emit("authenticated", authStore.client);
        emit("close");
    } catch (err) {
        error.value = err.response?.data?.message || "Não foi possível criar a conta.";
    } finally {
        submitting.value = false;
    }
};

const login = async () => {
    error.value = "";

    if (!loginForm.identifier.trim() || !loginForm.password) {
        error.value = "Indique o email ou telemóvel e a password.";
        return;
    }

    submitting.value = true;

    try {
        await authStore.login(loginForm.identifier.trim(), loginForm.password);
        document.body.style.overflow = "";
        emit("authenticated", authStore.client);
        emit("close");
    } catch (err) {
        error.value = err.response?.data?.message || "Não foi possível entrar.";
    } finally {
        submitting.value = false;
    }
};

const handleEscape = (event) => {
    if (event.key === "Escape") close();
};

if (typeof window !== "undefined") {
    window.addEventListener("keydown", handleEscape);
}

onBeforeUnmount(() => {
    window.removeEventListener("keydown", handleEscape);
    document.body.style.overflow = "";
});
</script>

<template>
    <Teleport to="body">
        <div v-if="open" class="public-auth-backdrop" @click.self="close">
            <div class="public-auth-modal" role="dialog" aria-modal="true">
                <button type="button" class="public-auth-close" aria-label="Fechar" @click="close">
                    <i class="bi bi-x-lg"></i>
                </button>

                <span class="public-auth-icon"><i class="bi bi-mortarboard-fill"></i></span>
                <h2>{{ title }}</h2>
                <p class="public-auth-lead">{{ message }}</p>

                <div class="public-auth-tabs">
                    <button type="button" :class="{ active: mode === 'register' }" @click="mode = 'register'; error = ''">
                        Criar conta
                    </button>
                    <button type="button" :class="{ active: mode === 'login' }" @click="mode = 'login'; error = ''">
                        Entrar
                    </button>
                </div>

                <div v-if="error" class="alert alert-danger py-2 small">{{ error }}</div>

                <form v-if="mode === 'register'" class="row g-2" @submit.prevent="register">
                    <div class="col-12">
                        <label class="form-label">Nome completo *</label>
                        <input v-model="registerForm.name" class="form-control" type="text" autocomplete="name" placeholder="Seu nome completo">
                    </div>
                    <div class="col-md-6">
                        <label class="form-label">Email *</label>
                        <input v-model="registerForm.email" class="form-control" type="email" autocomplete="email" placeholder="aluno@gmail.com">
                    </div>
                    <div class="col-md-6">
                        <label class="form-label">Telemóvel *</label>
                        <input v-model="registerForm.phone" class="form-control" type="tel" autocomplete="tel" placeholder="84 123 4567">
                    </div>
                    <div class="col-12">
                        <label class="form-label">Morada *</label>
                        <input v-model="registerForm.address" class="form-control" type="text" placeholder="Cidade / bairro">
                    </div>
                    <div class="col-12">
                        <label class="form-label">Password *</label>
                        <input v-model="registerForm.password" class="form-control" type="password" autocomplete="new-password" placeholder="Mínimo 6 caracteres">
                    </div>
                    <div class="col-12">
                        <button class="btn public-auth-submit" type="submit" :disabled="submitting">
                            <span v-if="submitting" class="spinner-border spinner-border-sm me-2"></span>
                            Criar conta e continuar
                        </button>
                    </div>
                </form>

                <form v-else class="row g-2" @submit.prevent="login">
                    <div class="col-12">
                        <label class="form-label">Email ou telemóvel</label>
                        <input v-model="loginForm.identifier" class="form-control" type="text" autocomplete="username" placeholder="aluno@gmail.com ou 84 123 4567">
                    </div>
                    <div class="col-12">
                        <label class="form-label">Password</label>
                        <input v-model="loginForm.password" class="form-control" type="password" autocomplete="current-password" placeholder="A sua password">
                    </div>
                    <div class="col-12">
                        <button class="btn public-auth-submit" type="submit" :disabled="submitting">
                            <span v-if="submitting" class="spinner-border spinner-border-sm me-2"></span>
                            Entrar e continuar
                        </button>
                    </div>
                </form>

                <p class="public-auth-note">
                    <i class="bi bi-shield-check"></i>
                    Os seus dados ficam guardados na área de estudante ADMISSÃO MZ.
                </p>
            </div>
        </div>
    </Teleport>
</template>

<style scoped>
.public-auth-backdrop {
    position: fixed;
    inset: 0;
    z-index: 3000;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 20px;
    overflow-y: auto;
    background: rgba(7, 24, 40, 0.64);
    backdrop-filter: blur(5px);
}

.public-auth-modal {
    position: relative;
    width: 100%;
    max-width: 540px;
    max-height: calc(100vh - 40px);
    overflow-y: auto;
    padding: 26px;
    border-radius: 20px;
    background: #fff;
    box-shadow: 0 30px 80px rgba(7, 24, 40, 0.35);
}

.public-auth-close {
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

.public-auth-icon {
    display: grid;
    width: 46px;
    height: 46px;
    margin-bottom: 10px;
    place-items: center;
    border-radius: 13px;
    color: #fff;
    background: linear-gradient(135deg, #2d607e, #319c8e);
}

.public-auth-modal h2 {
    margin: 0 0 4px;
    color: #173653;
    font-size: 1.28rem;
    font-weight: 780;
}

.public-auth-lead {
    margin: 0 0 15px;
    color: #6c8294;
    font-size: 0.82rem;
    line-height: 1.55;
}

.public-auth-tabs {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 5px;
    margin-bottom: 14px;
    padding: 4px;
    border: 1px solid #e3eaf0;
    border-radius: 10px;
    background: #f5f9fc;
}

.public-auth-tabs button {
    border: 0;
    border-radius: 8px;
    padding: 8px;
    color: #5b7285;
    background: transparent;
    font-size: 0.78rem;
    font-weight: 700;
}

.public-auth-tabs button.active {
    color: #123a56;
    background: #fff;
    box-shadow: 0 2px 8px rgba(23, 54, 83, 0.12);
}

.public-auth-modal .form-label {
    margin-bottom: 3px;
    color: #3c5669;
    font-size: 0.72rem;
    font-weight: 700;
}

.public-auth-modal .form-control {
    min-height: 40px;
    border-color: #dbe5ec;
    font-size: 0.82rem;
}

.public-auth-submit {
    width: 100%;
    margin-top: 4px;
    border: 0;
    border-radius: 9px;
    padding: 10px;
    color: #fff;
    background: linear-gradient(120deg, #2d607e, #22506a);
    font-size: 0.84rem;
    font-weight: 750;
}

.public-auth-note {
    margin: 12px 0 0;
    color: #8a9dae;
    font-size: 0.68rem;
    text-align: center;
}

.public-auth-note i {
    margin-right: 4px;
    color: #319c8e;
}
</style>
