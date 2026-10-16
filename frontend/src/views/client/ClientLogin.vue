<script setup>
import { reactive, ref } from "vue";
import { useRouter } from "vue-router";
import { useClientAuthStore } from "../../stores/clientAuthStore.js";

const router = useRouter();
const authStore = useClientAuthStore();

const error = ref("");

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

        <div class="auth-wrapper">

            <!-- LOGO -->

            <div class="brand text-center mb-4">

                <h1>
                    ADMISSÃO MZ
                </h1>

                <p>
                    Plataforma de preparação e admissão
                </p>

            </div>


            <!-- CARD -->

            <div class="auth-card">

                <div class="mb-4">

                    <h2>
                        Bem-vindo de volta
                    </h2>

                    <p>
                        Entre na sua conta de estudante.
                    </p>

                </div>


                <!-- ERRO -->

                <div
                    v-if="error"
                    class="alert alert-danger"
                >
                    {{ error }}
                </div>


                <!-- FORM -->

                <form
                    @submit.prevent="submitLogin"
                >

                    <!-- EMAIL -->

                    <div class="mb-3">

                        <label class="form-label">
                            Email
                        </label>

                        <input
                            v-model="form.email"
                            type="email"
                            class="form-control form-control-lg"
                            placeholder="exemplo@email.com"
                            autocomplete="email"
                        >

                    </div>


                    <!-- PASSWORD -->

                    <div class="mb-4">

                        <label class="form-label">
                            Password
                        </label>

                        <input
                            v-model="form.password"
                            type="password"
                            class="form-control form-control-lg"
                            placeholder="Digite a sua password"
                            autocomplete="current-password"
                        >

                    </div>


                    <!-- BUTTON -->

                    <button
                        type="submit"
                        class="btn btn-primary btn-lg w-100"
                        :disabled="authStore.loading"
                    >

                        <span
                            v-if="authStore.loading"
                        >
                            Entrando...
                        </span>

                        <span v-else>
                            Entrar
                        </span>

                    </button>

                </form>


                <!-- REGISTER -->

                <div class="register-link">

                    <span>
                        Ainda não possui uma conta?
                    </span>

                    <router-link
                        :to="{ name: 'ClientRegister' }"
                    >
                        Criar conta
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
            #e9f0ff
        );
}

.auth-wrapper {
    width: 100%;
    max-width: 460px;
}

.brand h1 {
    font-size: 30px;
    font-weight: 800;
    margin-bottom: 5px;
}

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
    text-decoration: none;
    font-weight: 600;
}

</style>

