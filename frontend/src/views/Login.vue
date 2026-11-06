<script setup>

import { ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import api from "../services/api";
import { startAdminSession } from "../utils/adminSession.js";

const router = useRouter();
const route = useRoute();
const email = ref("");
const password = ref("");
const error = ref("");
const loading = ref(false);

// O router manda para aqui com ?expired=1 quando a sessão anterior
// expirou (inatividade) ou foi recusada pelo servidor.
const notice = ref(
    route.query.expired
        ? "A sua sessão expirou. Inicie sessão novamente."
        : ""
);

const login = async () => {
    try {
        loading.value = true;
        error.value = "";
        const response = await api.post("/auth/login",{
                email: email.value,
                password: password.value
            }
        );

        /*
         * startAdminSession guarda o token, o utilizador e o instante
         * do login, e liga o relógio de inatividade (15 min).
         */
        startAdminSession(
            response.data.token,
            response.data.user
        );

        router.replace("/auth");

    } catch (err) {
        error.value = err.response?.data?.message || "Erro ao realizar login.";
    } finally {
        loading.value = false;
    }
};

</script>

<template>
    <div class="container-fluid min-vh-100 bg-light">
        <div class="row justify-content-center align-items-center min-vh-100">
            <div class="col-md-5 col-lg-4">
                <div class="card shadow border-0">
                    <div class="card-body p-4">
                        <div class="text-center mb-4">
                            <i class="bi bi-person-circle display-3"></i>
                            <h3 class="mt-3">Bem vindo de volta</h3>
                            <p class="text-muted">Faça login para continuar</p>
                        </div>

                        <div v-if="notice && !error" class="alert alert-warning">
                            <i class="bi bi-clock-history me-2"></i>{{ notice }}
                        </div>

                        <div v-if="error" class="alert alert-danger">{{ error }}</div>
                        <form @submit.prevent="login">
                            <div class="mb-3">
                                <label class="form-label">Email</label>
                                <input v-model="email" type="email" class="form-control" autocomplete="off" required/>
                            </div>

                            <div class="mb-3">
                                <label class="form-label">Senha</label>
                                <input v-model="password" type="password" class="form-control" autocomplete="off" required/>
                            </div>

                            <button class="btn btn-primary w-100" :disabled="loading">
                                <span v-if="loading" class="spinner-border spinner-border-sm me-2"></span>
                                {{loading ? "Entrando..." : "Entrar"}}
                            </button>
                        </form>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>