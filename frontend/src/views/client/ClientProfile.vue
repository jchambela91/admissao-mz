<script setup>
import { onMounted } from "vue";
import { useRouter } from "vue-router";
import { useClientAuthStore } from "../../stores/clientAuthStore.js";
import logoAdmissao from "../../assets/logo-admissao.jpeg";

const router = useRouter();
const authStore = useClientAuthStore();


onMounted(async () => {

    try {

        await authStore.getMe();

    } catch (error) {

        authStore.logout();

        router.push({
            name: "ClientLogin"
        });
    }
});
</script>


<template>

    <div class="profile-page">

        <!-- NAVBAR -->

        <nav class="navbar bg-white shadow-sm">

            <div class="container-fluid px-4">

                <router-link
                    :to="{ name: 'ClientDashboard' }"
                    class="navbar-brand fw-bold"
                >
                    <img :src="logoAdmissao" alt="Admissão MZ" class="detail-brand-logo">
                </router-link>


                <router-link
                    :to="{ name: 'ClientDashboard' }"
                    class="btn btn-outline-primary"
                >
                    ← Dashboard
                </router-link>

            </div>

        </nav>


        <!-- CONTENT -->

        <main class="container py-5">

            <div class="profile-card">

                <div class="mb-4">

                    <span class="section-label">
                        MINHA CONTA
                    </span>

                    <h1>
                        Meu Perfil
                    </h1>

                    <p>
                        Consulte os seus dados pessoais.
                    </p>

                </div>


                <div class="row g-4">

                    <!-- NOME -->

                    <div class="col-md-6">

                        <label class="form-label">
                            Nome completo
                        </label>

                        <input
                            :value="authStore.client?.name"
                            class="form-control form-control-lg"
                            readonly
                        >

                    </div>


                    <!-- EMAIL -->

                    <div class="col-md-6">

                        <label class="form-label">
                            Email
                        </label>

                        <input
                            :value="authStore.client?.email"
                            type="email"
                            class="form-control form-control-lg"
                            readonly
                        >

                    </div>


                    <!-- PHONE -->

                    <div class="col-md-6">

                        <label class="form-label">
                            Telefone
                        </label>

                        <input
                            :value="authStore.client?.phone"
                            class="form-control form-control-lg"
                            readonly
                        >

                    </div>


                    <!-- PROFESSION -->

                    <div class="col-md-6">

                        <label class="form-label">
                            Profissão
                        </label>

                        <input
                            :value="authStore.client?.profession || 'Não informado'"
                            class="form-control form-control-lg"
                            readonly
                        >

                    </div>


                    <!-- ADDRESS -->

                    <div class="col-12">

                        <label class="form-label">
                            Morada
                        </label>

                        <input
                            :value="authStore.client?.address"
                            class="form-control form-control-lg"
                            readonly
                        >

                    </div>

                </div>


                <div class="mt-5">

                    <router-link
                        :to="{ name: 'ClientDashboard' }"
                        class="btn btn-primary"
                    >
                        Voltar ao Dashboard
                    </router-link>

                </div>

            </div>

        </main>

    </div>

</template>


<style scoped>
.detail-brand-logo { display: block; width: 130px; height: 58px; object-fit: contain; }

.profile-page {
    min-height: 100vh;
    background: #f5f7fb;
}

.profile-card {
    max-width: 900px;
    margin: auto;

    background: white;

    padding: 40px;

    border-radius: 20px;

    box-shadow:
        0 5px 25px
        rgba(0, 0, 0, 0.05);
}

.section-label {
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 1px;
    color: #6c757d;
}

.profile-card h1 {
    font-weight: 800;
    margin-top: 8px;
}

.profile-card p {
    color: #6c757d;
}

.form-label {
    font-weight: 600;
}

</style>
