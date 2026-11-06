<script setup>

import { computed, ref} from "vue";
import {useRouter} from "vue-router";
import api from "../services/api";
import { clearAdminSession } from "../utils/adminSession.js";

const router = useRouter();
const showMenu = ref(false);

const user = computed(() =>{
        const storedUser = localStorage.getItem("user");
        return storedUser  ? JSON.parse(storedUser): null;
    });
const toggleMenu = () => {showMenu.value = !showMenu.value;
};


const logout = async () => {
    const confirmLogout = window.confirm(
            "Deseja realmente terminar a sessão?"
        );
    if (!confirmLogout) {
        return;
    }

    showMenu.value = false;

    // O token é preciso para o servidor saber qual sessão revogar.
    const token = localStorage.getItem("token");

    // Limpa já a UI e o relógio de inatividade.
    clearAdminSession();

    try {
        if (token) {
            /*
             * Revogar em base de dados: sem isto o token continuaria
             * válido até expirar, mesmo depois de "Sair".
             */
            await api.post(
                "/auth/logout",
                {},
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    },
                    timeout: 5000
                }
            );
        }
    } catch (error) {
        // Servidor indisponível: a sessão local já foi limpa.
    }

    router.replace("/admin/login");
};

</script>


<template>
    <nav class="navbar navbar-expand-lg bg-white border-bottom shadow-sm px-4">
        <div class="container-fluid">

            <!-- TÍTULO -->
            <span class="navbar-brand mb-0 h1">
                Dashboard
            </span>

            <!-- USUÁRIO -->
            <div
                v-if="user"
                class="d-flex align-items-center gap-3"
            >
                <!-- DADOS DO USUÁRIO -->
                <div class="text-end">
                    <div class="fw-semibold">
                        {{ user.name }}
                    </div>

                    <small class="text-muted">
                        {{ user.level }}
                    </small>
                </div>

                <!-- MENU DO USUÁRIO -->
                <div class="position-relative">

                    <!-- BOTÃO PERFIL -->
                    <button
                        type="button"
                        class="btn btn-light rounded-circle"
                        @click="toggleMenu"
                    >
                        <i class="bi bi-person-circle fs-4"></i>
                    </button>

                    <!-- DROPDOWN -->
                    <div
                        v-if="showMenu"
                        class="dropdown-menu dropdown-menu-end show shadow border-0 position-absolute"
                        style="right: 0; top: 48px; min-width: 160px; z-index: 2000;"
                    >
                        <button
                            type="button"
                            class="dropdown-item text-danger"
                            @click="logout"
                        >
                            <i class="bi bi-box-arrow-right me-2"></i>
                            Sair
                        </button>
                    </div>

                </div>
            </div>

        </div>
    </nav>
</template>