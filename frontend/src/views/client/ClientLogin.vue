<script setup>
import { reactive, ref } from "vue";
import { useRouter } from "vue-router";
import { useClientAuthStore } from "../../stores/clientAuthStore.js";
import logoAdmissao from "../../assets/logo-admissao.jpeg";

const router = useRouter();
const authStore = useClientAuthStore();

const error = ref("");
const showPassword = ref(false);

const form = reactive({
    email: "",
    password: ""
});


const submitLogin = async () => {

    error.value = "";

    if (!form.email || !form.password) {

        error.value =
            "Informe o email e a password.";

        return;
    }


    try {

        await authStore.login(
            form.email,
            form.password
        );

        router.push({
            name: "ClientDashboard"
        });

    } catch (err) {

        error.value =
            err.response?.data?.message ||
            "Não foi possível realizar o login.";
    }
};
</script>


<template>

    <div class="auth-page">
        <div class="auth-shell">
            <section class="welcome-panel">
                <img :src="logoAdmissao" alt="Admissão MZ — Preparação para o seu futuro" class="login-brand-logo">
                <h1>Prepare hoje<br><span>o seu futuro</span></h1>
                <p class="welcome-copy">A sua plataforma de preparação e admissão ao ensino superior em Moçambique.</p>

                <ul class="benefits-list">
                    <li><span class="benefit-icon"><i class="bi bi-book"></i></span><span>Exames anteriores<br>com resolução</span></li>
                    <li><span class="benefit-icon mint"><i class="bi bi-bar-chart-line"></i></span><span>Simulacros e testes<br>por disciplina</span></li>
                    <li><span class="benefit-icon mint"><i class="bi bi-mortarboard"></i></span><span>Informação sobre universidades<br>e cursos</span></li>
                    <li><span class="benefit-icon"><i class="bi bi-people"></i></span><span>Acompanhamento da sua evolução</span></li>
                </ul>

                <div class="study-illustration" aria-hidden="true">
                    <div class="illustration-orbit orbit-one"></div>
                    <div class="illustration-orbit orbit-two"></div>
                    <div class="illustration-laptop"><i class="bi bi-window"></i><span></span><span></span><span></span></div>
                    <div class="book-stack"><span></span><span></span><span></span></div>
                    <div class="illustration-cap"><i class="bi bi-mortarboard-fill"></i></div>
                </div>
            </section>

            <section class="auth-card">
                <header class="form-heading">
                    <h2>Bem-vindo de volta</h2>
                    <p>Entre na sua conta de estudante.</p>
                </header>

                <div v-if="error" class="alert alert-danger" role="alert">{{ error }}</div>

                <form @submit.prevent="submitLogin">
                    <div class="mb-3">
                        <label class="form-label" for="login-email">Email</label>
                        <div class="input-with-icon">
                            <i class="bi bi-envelope"></i>
                            <input id="login-email" v-model="form.email" type="email" class="form-control" placeholder="Exemplo: aluno@gmail.com" autocomplete="email">
                        </div>
                    </div>

                    <div class="mb-3">
                        <label class="form-label" for="login-password">Palavra-passe</label>
                        <div class="input-with-icon">
                            <i class="bi bi-lock"></i>
                            <input id="login-password" v-model="form.password" :type="showPassword ? 'text' : 'password'" class="form-control" placeholder="Digite a sua palavra-passe" autocomplete="current-password">
                            <button class="password-toggle" type="button" :aria-label="showPassword ? 'Ocultar palavra-passe' : 'Mostrar palavra-passe'" @click="showPassword = !showPassword"><i :class="showPassword ? 'bi bi-eye-slash' : 'bi bi-eye'"></i></button>
                        </div>
                    </div>

                    <button type="submit" class="btn login-submit w-100" :disabled="authStore.loading">
                        <span v-if="authStore.loading">A entrar...</span>
                        <template v-else>Entrar <i class="bi bi-arrow-right"></i></template>
                    </button>
                </form>

                <div class="social-divider"><span>ou continue com</span></div>

                <div class="social-login-options">
                    <button type="button" class="social-login-button" disabled title="Login Google em breve">
                        <svg class="google-mark" viewBox="0 0 48 48" aria-hidden="true">
                            <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z" transform="translate(0 4)"/>
                            <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.47-4.72 7.16l7.62 5.91c4.45-4.11 7.14-10.16 7.14-17.54Z" transform="translate(0 0) scale(.92)"/>
                            <path fill="#FBBC05" d="M10.53 28.59a14.4 14.4 0 0 1 0-9.18l-7.98-6.19a23.9 23.9 0 0 0 0 21.56l7.98-6.19Z" transform="translate(2 1)"/>
                            <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.9-5.79l-7.62-5.91c-2.12 1.42-4.83 2.26-8.28 2.26-6.26 0-11.57-4.22-13.46-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z" transform="translate(0 -3) scale(.94)"/>
                        </svg>
                        <span>Entrar com Google</span>
                    </button>
                    <button type="button" class="social-login-button" disabled title="Login Microsoft em breve">
                        <svg class="microsoft-mark" viewBox="0 0 24 24" aria-hidden="true">
                            <path fill="#f25022" d="M1 1h10v10H1z"/><path fill="#7fba00" d="M13 1h10v10H13z"/><path fill="#00a4ef" d="M1 13h10v10H1z"/><path fill="#ffb900" d="M13 13h10v10H13z"/>
                        </svg>
                        <span>Entrar com Microsoft</span>
                    </button>
                </div>
                <p class="social-login-note">Login com Google e Microsoft estará disponível em breve.</p>

                <div class="register-link">
                    Ainda não possui uma conta?
                    <router-link :to="{ name: 'ClientRegister' }">Criar conta</router-link>
                </div>
            </section>
        </div>
    </div>

</template>


<style scoped>

.auth-page {
    min-height: 620px;
    display: flex;
    align-items: center;
    padding: 38px 24px;
    overflow: hidden;
    background: linear-gradient(120deg, #f4faff, #e9f5fb 58%, #f7fbfd);
}

.auth-shell {
    width: 100%;
    max-width: 1320px;
    margin: 0 auto;
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(370px, .75fr);
    align-items: center;
    gap: clamp(36px, 7vw, 100px);
}

.welcome-panel {
    position: relative;
    min-height: 500px;
    padding: 24px 18px;
    color: #142f4c;
}

.welcome-badge {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 7px 13px;
    color: #2d6b8d;
    background: rgba(255,255,255,.72);
    border: 1px solid #cfe4ef;
    border-radius: 30px;
    font-size: .78rem;
    font-weight: 750;
}
.login-brand-logo { display: block; width: 155px; height: 82px; object-fit: contain; }

.welcome-panel h1 { margin: 28px 0 14px; font-size: clamp(2.5rem, 4vw, 3.5rem); line-height: 1.05; font-weight: 850; letter-spacing: -.045em; }
.welcome-panel h1 span { color: #247ca2; }
.welcome-copy { max-width: 460px; color: #5d7488; font-size: 1.08rem; line-height: 1.6; }
.benefits-list { position: relative; z-index: 2; display: grid; gap: 13px; padding: 12px 0 0; margin: 0; list-style: none; color: #455e75; font-size: .88rem; font-weight: 600; }
.benefits-list li { display: flex; align-items: center; gap: 13px; }
.benefit-icon { width: 43px; height: 43px; flex: 0 0 43px; display: grid; place-items: center; border-radius: 50%; color: #1681ae; background: #dceffa; font-size: 1.1rem; }
.benefit-icon.mint { color: #299c8c; background: #dff5ef; }
.study-illustration { position: absolute; width: 350px; height: 280px; right: -18px; bottom: -10px; }
.illustration-orbit { position: absolute; border-radius: 50%; pointer-events: none; }
.orbit-one { width: 275px; height: 275px; right: 10px; bottom: -95px; background: rgba(118,205,224,.22); }
.orbit-two { width: 170px; height: 170px; right: -35px; bottom: 40px; background: rgba(112,213,190,.2); }
.illustration-laptop { position: absolute; right: 4px; bottom: 52px; width: 210px; height: 135px; padding: 17px; border: 8px solid #1e5d82; border-bottom-width: 14px; border-radius: 12px 12px 6px 6px; background: #f8fcff; color: #2585b3; box-shadow: 0 15px 28px rgba(30,77,111,.2); transform: rotate(4deg); font-size: 1.2rem; }
.illustration-laptop span { display: block; height: 8px; margin: 7px 0 0 25px; border-radius: 8px; background: #d5eaf5; }
.illustration-laptop span:nth-of-type(2) { width: 72%; }
.illustration-laptop span:nth-of-type(3) { width: 55%; }
.book-stack { position: absolute; z-index: 1; left: 10px; bottom: 17px; width: 210px; }
.book-stack span { display: block; height: 24px; margin-top: 4px; border: 2px solid rgba(31,105,136,.2); border-radius: 5px 13px 7px 5px; background: linear-gradient(90deg,#2ca7a0 0 12px,#fff 12px 100%); box-shadow: 0 6px 12px rgba(24,83,112,.12); transform: skewY(3deg); }
.book-stack span:nth-child(2) { width: 92%; margin-left: 7px; background: linear-gradient(90deg,#2588bd 0 12px,#fff 12px 100%); }
.book-stack span:nth-child(3) { width: 84%; margin-left: 16px; background: linear-gradient(90deg,#30a697 0 12px,#fff 12px 100%); }
.illustration-cap { position: absolute; z-index: 3; left: 95px; bottom: 100px; width: 90px; height: 42px; display: grid; place-items: center; color: #f3a72d; background: #15577f; clip-path: polygon(50% 0,100% 35%,50% 72%,0 35%); font-size: 1.25rem; }

.auth-card {
    position: relative;
    z-index: 2;
    width: 100%;
    max-width: 500px;
    justify-self: end;
    background: #fff;
    border: 1px solid rgba(226,237,244,.9);
    border-radius: 22px;
    padding: clamp(22px, 2.5vw, 30px);
    box-shadow: 0 22px 60px rgba(28,67,97,.11);
}

.form-heading h2 { margin-bottom: 5px; color: #142f4c; font-size: 1.85rem; font-weight: 800; letter-spacing: -.03em; }
.form-heading p { margin-bottom: 18px; color: #708398; }
.form-label { color: #304a63; font-size: .88rem; font-weight: 650; }
.input-with-icon { position: relative; display: flex; align-items: center; }
.input-with-icon > i { position: absolute; left: 15px; z-index: 1; color: #647d95; font-size: 1.1rem; }
.input-with-icon .form-control { height: 40px; padding: 7px 40px 7px 42px; border: 1px solid #dfe8ef; border-radius: 10px; color: #173653; font-size: .82rem; }
.input-with-icon .form-control:focus { border-color: #6cb3d2; box-shadow: 0 0 0 .2rem rgba(48,137,177,.12); }
.password-toggle { position: absolute; right: 11px; z-index: 1; width: 34px; height: 34px; border: 0; border-radius: 8px; color: #667e94; background: transparent; }
.password-toggle:hover { color: #247ca2; background: #eef7fb; }
.login-submit { min-height: 39px; margin-top: 2px; display: flex; align-items: center; justify-content: center; gap: 10px; border: 0; border-radius: 9px; color: #fff; background: linear-gradient(110deg,#1685b0,#21678f); font-size: .82rem; font-weight: 750; }
.login-submit:hover:not(:disabled) { color: #fff; background: linear-gradient(110deg,#11769e,#1a587c); }
.login-submit i { position: absolute; right: 16px; font-size: 1.15rem; }
.login-submit { position: relative; }

.register-link { margin-top: 16px; text-align: center; color: #718397; font-size: .84rem; }
.register-link a { margin-left: 5px; color: #247ca2; text-decoration: none; font-weight: 750; }
.register-link a:hover { text-decoration: underline; }
.social-divider { display: flex; align-items: center; gap: 12px; margin: 13px 0 10px; color: #8192a3; font-size: .72rem; }
.social-divider::before, .social-divider::after { content: ""; height: 1px; flex: 1; background: #e5ebf0; }
.social-login-options { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.social-login-button { position: relative; min-height: 40px; display: flex; align-items: center; justify-content: center; gap: 7px; padding: 6px 8px; border: 1px solid #e1e8ee; border-radius: 10px; color: #40586f; background: #fff; font-size: .72rem; font-weight: 650; }
.social-login-button:disabled { opacity: .78; cursor: not-allowed; }
.social-login-note { margin: 6px 0 0; text-align: center; color: #8796a5; font-size: .65rem; }
.google-mark { width: 18px; height: 18px; flex: 0 0 18px; }
.microsoft-mark { width: 16px; height: 16px; flex: 0 0 16px; }

@media (max-width: 900px) {
    .auth-shell { grid-template-columns: minmax(0, .9fr) minmax(380px, 1fr); gap: 24px; }
    .study-illustration { right: -70px; opacity: .78; }
}

@media (min-width: 701px) {
    .welcome-panel h1 { font-size: clamp(2.2rem, 3.5vw, 3rem); }
    .form-heading h2 { font-size: 1.65rem; }
}

@media (max-width: 700px) {
    .auth-page { min-height: auto; padding: 22px 16px 38px; }
    .auth-shell { max-width: 520px; grid-template-columns: 1fr; gap: 20px; }
    .welcome-panel { min-height: auto; padding: 10px 4px 0; }
    .login-brand-logo { width: 128px; height: 68px; }
    .welcome-panel h1 { margin: 18px 0 8px; font-size: clamp(1.9rem, 8vw, 2.35rem); }
    .welcome-copy { max-width: 100%; margin-bottom: 12px; font-size: .95rem; }
    .benefits-list { grid-template-columns: 1fr 1fr; gap: 10px; padding-top: 5px; font-size: .75rem; }
    .benefits-list li { gap: 8px; }
    .benefit-icon { width: 35px; height: 35px; flex-basis: 35px; font-size: .95rem; }
    .study-illustration { display: none; }
    .auth-card { padding: 20px 17px; border-radius: 16px; }
    .form-heading h2 { font-size: 1.55rem; }
    .social-login-options { grid-template-columns: 1fr; }
}

</style>

