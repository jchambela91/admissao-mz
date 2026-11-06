<script setup>
import { onMounted, reactive, ref } from "vue";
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

const form = reactive({

    name: "",
    address: "",
    phone: "",
    email: "",
    profession: "",

    password: "",
    password_confirmation: ""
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

    } catch (err) {

        inviteToken.value = "";
    }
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

        error.value =
            "Preencha todos os campos obrigatórios.";

        return;
    }


    if (form.password.length < 6) {

        error.value =
            "A password deve ter pelo menos 6 caracteres.";

        return;
    }


    if (
        form.password !==
        form.password_confirmation
    ) {

        error.value =
            "As passwords não coincidem.";

        return;
    }


    try {

        await authStore.register({

            name: form.name,
            address: form.address,
            phone: form.phone,
            email: form.email,
            profession: form.profession,
            password: form.password,
            referral: inviteToken.value || undefined
        });


        success.value =
            "Conta criada com sucesso!";


        setTimeout(() => {

            router.push({
                name: "ClientLogin"
            });

        }, 1000);


    } catch (err) {

        error.value =
            err.response?.data?.message ||
            "Erro ao criar a conta.";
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
                    Criar conta
                </h2>

                <p class="mb-4">
                    Preencha os seus dados para começar.
                </p>


                <!-- CONVITE DE RECOMENDAÇÃO -->

                <div
                    v-if="referralNotice"
                    class="alert alert-info py-2"
                >
                    {{ referralNotice }}
                </div>


                <!-- ERROR -->

                <div
                    v-if="error"
                    class="alert alert-danger"
                >
                    {{ error }}
                </div>


                <!-- SUCCESS -->

                <div
                    v-if="success"
                    class="alert alert-success"
                >
                    {{ success }}
                </div>


                <form
                    @submit.prevent="submitRegister"
                >

                    <!-- NAME -->

                    <div class="mb-3">

                        <label class="form-label">
                            Nome completo *
                        </label>

                        <input
                            v-model="form.name"
                            type="text"
                            class="form-control"
                            placeholder="Seu nome completo"
                        >

                    </div>


                    <!-- ADDRESS -->

                    <div class="mb-3">

                        <label class="form-label">
                            Morada *
                        </label>

                        <input
                            v-model="form.address"
                            type="text"
                            class="form-control"
                            placeholder="Cidade / Bairro"
                        >

                    </div>


                    <!-- PHONE -->

                    <div class="mb-3">

                        <label class="form-label">
                            Telefone *
                        </label>

                        <input
                            v-model="form.phone"
                            type="tel"
                            class="form-control"
                            placeholder="+258 84..."
                        >

                    </div>


                    <!-- EMAIL -->

                    <div class="mb-3">

                        <label class="form-label">
                            Email *
                        </label>

                        <input
                            v-model="form.email"
                            type="email"
                            class="form-control"
                            placeholder="seuemail@gmail.com"
                        >

                    </div>


                    <!-- PROFESSION -->

                    <div class="mb-3">

                        <label class="form-label">
                            Profissão
                        </label>

                        <input
                            v-model="form.profession"
                            type="text"
                            class="form-control"
                            placeholder="Profissão"
                        >

                    </div>


                    <!-- PASSWORD -->

                    <div class="mb-3">

                        <label class="form-label">
                            Password *
                        </label>

                        <input
                            v-model="form.password"
                            type="password"
                            class="form-control"
                            placeholder="Mínimo 6 caracteres"
                        >

                    </div>


                    <!-- CONFIRM -->

                    <div class="mb-4">

                        <label class="form-label">
                            Confirmar password *
                        </label>

                        <input
                            v-model="form.password_confirmation"
                            type="password"
                            class="form-control"
                            placeholder="Repita a password"
                        >

                    </div>


                    <!-- SUBMIT -->

                    <button
                        type="submit"
                        class="btn btn-primary btn-sm w-100"
                        :disabled="authStore.loading"
                    >

                        <span
                            v-if="authStore.loading"
                        >
                            Criando conta...
                        </span>

                        <span v-else>
                            Criar conta
                        </span>

                    </button>

                </form>


                <div class="register-link">

                    <span>
                        Já possui uma conta?
                    </span>

                    <router-link
                        :to="{ name: 'ClientLogin' }"
                    >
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

</style>

