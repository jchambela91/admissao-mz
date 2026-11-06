<script setup>
import { computed, onMounted, reactive, ref } from "vue";
import { useRouter } from "vue-router";
import { useClientAuthStore } from "../../stores/clientAuthStore.js";
import api from "../../services/api.js";
import ClientHeader from "../../components/client/ClientHeader.vue";
import ClientSidebar from "../../components/client/ClientSidebar.vue";

const router = useRouter();
const authStore = useClientAuthStore();

const recommendations = ref([]);
const loadingRecommendations = ref(false);
const recommendationsError = ref("");

const showModal = ref(false);
const submitting = ref(false);
const formError = ref("");
const inviteResult = ref(null);
const copied = ref(false);

const recommendForm = reactive({
    name: "",
    email: ""
});

const initials = computed(() =>
    (authStore.client?.name || "A").charAt(0).toUpperCase()
);

const totalRecommendations = computed(() => recommendations.value.length);

const subscribedRecommendations = computed(() =>
    recommendations.value.filter((item) => item.status === "subscribed").length
);

const statusClass = (status) => `status-${status || "pending"}`;

const statusLabel = (recommendation) => {
    if (recommendation.status_label) {
        return recommendation.status_label;
    }

    return {
        pending: "Pendente",
        registered: "Não subscrito",
        subscribed: "Subscrito"
    }[recommendation.status] || "Pendente";
};

const loadRecommendations = async () => {

    loadingRecommendations.value = true;
    recommendationsError.value = "";

    try {

        const response = await api.get("/client-auth/recommendations");
        recommendations.value = response.data?.recommendations || [];
    } catch (error) {

        recommendationsError.value =
            error.response?.data?.message ||
            "Não foi possível carregar as recomendações.";
    } finally {

        loadingRecommendations.value = false;
    }
};

const openModal = () => {

    recommendForm.name = "";
    recommendForm.email = "";
    formError.value = "";
    inviteResult.value = null;
    copied.value = false;
    showModal.value = true;
};

const closeModal = () => {
    if (submitting.value){
        return;
    }
    showModal.value = false;
};

const submitRecommendation = async () => {
    formError.value = "";

    const name = recommendForm.name.trim();
    const email = recommendForm.email.trim();

    if (name.length < 2) {
        formError.value = "Indique o nome da pessoa que quer recomendar.";
        return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        formError.value = "Indique um email válido.";
        return;
    }

    submitting.value = true;
    try {
        const response = await api.post("/client-auth/recommendations",{name,email}
        );
        inviteResult.value = {...response.data,email};
        recommendForm.name = "";
        recommendForm.email = "";
        await loadRecommendations();

    } catch (error){
        formError.value =
            error.response?.data?.message ||
            "Não foi possível criar a recomendação.";

    } finally {
        submitting.value = false;
    }
};

const copyInviteLink = async () => {
    const link = inviteResult.value?.signup_url;

    if (!link) {
        return;
    }
    try {
        await navigator.clipboard.writeText(link);
    } catch (error) {
        const input = document.getElementById("invite-link");
        input?.select();
        document.execCommand("copy");
    }

    copied.value = true;

    setTimeout(() => {
        copied.value = false;
    }, 2200);
};

onMounted(async () => {

    try {
        await authStore.getMe();
    } catch (error) {
        authStore.logout();
        router.push({
            name: "ClientLogin"
        });

        return;
    }

    await loadRecommendations();
});
</script>


<template>

    <div class="profile-page">

        <ClientHeader />

        <div class="dashboard-layout">

            <ClientSidebar active="settings" />

            <main class="profile-content">

                <section class="page-head">
                    <div class="page-heading">
                        <span class="page-icon">
                            <i class="bi bi-person-gear"></i>
                        </span>

                        <div>
                            <h1 class="page-title">Meu Perfil</h1>
                            <p class="page-subtitle">
                                Consulte os seus dados pessoais e de contacto.
                            </p>
                        </div>
                    </div>
                </section>

                <div class="profile-grid">

                    <div class="profile-column">

                        <div class="profile-card">

                            <div class="profile-card-head">
                                <div>
                                    <span class="section-label">MINHA CONTA</span>
                                    <h2>Dados pessoais</h2>
                                </div>

                                <span class="profile-avatar">
                                    {{ initials }}
                                </span>
                            </div>

                            <div class="row g-3">

                                <div class="col-sm-6">
                                    <label class="form-label">Nome completo</label>
                                    <input
                                        :value="authStore.client?.name"
                                        class="form-control"
                                        readonly
                                    >
                                </div>

                                <div class="col-sm-6">
                                    <label class="form-label">Email</label>
                                    <input
                                        :value="authStore.client?.email"
                                        type="email"
                                        class="form-control"
                                        readonly
                                    >
                                </div>

                                <div class="col-sm-6">
                                    <label class="form-label">Telefone</label>
                                    <input
                                        :value="authStore.client?.phone"
                                        class="form-control"
                                        readonly
                                    >
                                </div>

                                <div class="col-sm-6">
                                    <label class="form-label">Profissão</label>
                                    <input
                                        :value="authStore.client?.profession || 'Não informado'"
                                        class="form-control"
                                        readonly
                                    >
                                </div>

                                <div class="col-12">
                                    <label class="form-label">Morada</label>
                                    <input
                                        :value="authStore.client?.address"
                                        class="form-control"
                                        readonly
                                    >
                                </div>

                            </div>

                            <div class="profile-actions">
                                <RouterLink
                                    :to="{ name: 'ClientDashboard' }"
                                    class="btn-back"
                                >
                                    <i class="bi bi-arrow-left"></i>
                                    Voltar ao Dashboard
                                </RouterLink>
                            </div>

                        </div>

                        <section class="recommend-panel">

                            <span class="recommend-icon">
                                <i class="bi bi-person-plus-fill"></i>
                            </span>

                            <div class="recommend-copy">
                                <strong>Recomende um amigo</strong>
                                <p>Convide alguém para estudar connosco na Admissão MZ.</p>
                            </div>

                            <button
                                type="button"
                                class="btn-recommend"
                                @click="openModal"
                            >
                                <i class="bi bi-send"></i>
                                Recomendar
                            </button>

                        </section>

                    </div>

                    <section class="recommendations-card">

                        <div class="recommendations-head">
                            <div>
                                <span class="section-label">CONVITES</span>
                                <h2>Alunos recomendados</h2>
                            </div>

                            <span class="count-pill">
                                {{ totalRecommendations }}
                            </span>
                        </div>

                        <div class="recommendations-summary">
                            <span>
                                <strong>{{ subscribedRecommendations }}</strong>
                                subscritos
                            </span>
                            <span>
                                <strong>{{ totalRecommendations - subscribedRecommendations }}</strong>
                                sem subscrição
                            </span>
                        </div>

                        <div
                            v-if="loadingRecommendations"
                            class="table-state"
                        >
                            <i class="bi bi-arrow-repeat spin"></i>
                            A carregar recomendações...
                        </div>

                        <div
                            v-else-if="recommendationsError"
                            class="table-state is-error"
                        >
                            {{ recommendationsError }}
                        </div>

                        <div
                            v-else-if="!totalRecommendations"
                            class="table-state is-empty"
                        >
                            <i class="bi bi-people"></i>
                            <strong>Ainda não recomendou ninguém.</strong>
                            <span>Use o botão Recomendar para enviar o primeiro convite.</span>
                        </div>

                        <div
                            v-else
                            class="table-responsive"
                        >
                            <table class="table recommendations-table align-middle mb-0">
                                <thead>
                                    <tr>
                                        <th>Nome</th>
                                        <th>Contacto</th>
                                        <th class="text-end">Estado</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    <tr
                                        v-for="item in recommendations"
                                        :key="item.id"
                                    >
                                        <td>
                                            <span class="student-name">
                                                {{ item.name }}
                                            </span>
                                        </td>

                                        <td>
                                            <span class="student-contact">
                                                {{ item.email }}
                                            </span>

                                            <span
                                                v-if="item.phone"
                                                class="student-phone"
                                            >
                                                {{ item.phone }}
                                            </span>
                                        </td>

                                        <td class="text-end">
                                            <span
                                                class="status-badge"
                                                :class="statusClass(item.status)"
                                            >
                                                {{ statusLabel(item) }}
                                            </span>
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>

                    </section>

                </div>

            </main>

        </div>

        <Teleport to="body">
            <Transition name="modal-fade">
                <div
                    v-if="showModal"
                    class="recommend-overlay"
                    @click.self="closeModal"
                >
                    <div
                        class="recommend-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="recommend-title"
                    >

                        <div class="recommend-modal-head">
                            <div>
                                <span class="section-label">NOVO CONVITE</span>
                                <h2 id="recommend-title">Recomendar aluno</h2>
                            </div>

                            <button
                                type="button"
                                class="modal-close"
                                aria-label="Fechar"
                                @click="closeModal"
                            >
                                <i class="bi bi-x-lg"></i>
                            </button>
                        </div>

                        <template v-if="!inviteResult">

                            <p class="modal-hint">
                                Indique o nome e o email. A pessoa recomendada
                                recebe um link para criar a conta na Admissão MZ.
                            </p>

                            <form @submit.prevent="submitRecommendation">

                                <div class="mb-3">
                                    <label
                                        class="form-label"
                                        for="recommend-name"
                                    >
                                        Nome
                                    </label>

                                    <input
                                        id="recommend-name"
                                        v-model="recommendForm.name"
                                        type="text"
                                        class="form-control"
                                        maxlength="150"
                                        placeholder="Nome completo"
                                        autocomplete="off"
                                    >
                                </div>

                                <div class="mb-3">
                                    <label
                                        class="form-label"
                                        for="recommend-email"
                                    >
                                        Email
                                    </label>

                                    <input
                                        id="recommend-email"
                                        v-model="recommendForm.email"
                                        type="email"
                                        class="form-control"
                                        maxlength="150"
                                        placeholder="email@exemplo.com"
                                        autocomplete="off"
                                    >
                                </div>

                                <div
                                    v-if="formError"
                                    class="form-alert"
                                >
                                    {{ formError }}
                                </div>

                                <div class="modal-actions">
                                    <button
                                        type="button"
                                        class="btn-cancel"
                                        @click="closeModal"
                                    >
                                        Cancelar
                                    </button>

                                    <button
                                        type="submit"
                                        class="btn-send"
                                        :disabled="submitting"
                                    >
                                        <i
                                            class="bi"
                                            :class="submitting ? 'bi-arrow-repeat spin' : 'bi-send'"
                                        ></i>
                                        {{ submitting ? "A enviar..." : "Enviar convite" }}
                                    </button>
                                </div>

                            </form>

                        </template>

                        <template v-else>

                            <div class="invite-success">

                                <span class="success-icon">
                                    <i class="bi bi-check-lg"></i>
                                </span>

                                <h3>Convite criado!</h3>

                                <p v-if="inviteResult.email_sent">
                                    <strong>{{ inviteResult.recommendation?.name || inviteResult.email }}</strong>
                                    vai receber o convite em
                                    <strong>{{ inviteResult.email }}</strong>.
                                </p>

                                <p v-else>
                                    Partilhe o link abaixo com
                                    <strong>{{ inviteResult.recommendation?.name || inviteResult.email }}</strong>
                                    para concluir o cadastro.
                                </p>

                                <div class="invite-link-row">
                                    <input
                                        id="invite-link"
                                        :value="inviteResult.signup_url"
                                        class="form-control"
                                        readonly
                                    >

                                    <button
                                        type="button"
                                        class="btn-copy"
                                        @click="copyInviteLink"
                                    >
                                        <i
                                            class="bi"
                                            :class="copied ? 'bi-check2' : 'bi-clipboard'"
                                        ></i>
                                        {{ copied ? "Copiado" : "Copiar" }}
                                    </button>
                                </div>

                                <button
                                    type="button"
                                    class="btn-done"
                                    @click="closeModal"
                                >
                                    Concluir
                                </button>

                            </div>

                        </template>

                    </div>
                </div>
            </Transition>
        </Teleport>

    </div>

</template>


<style scoped>
.profile-page {
    min-height: 100vh;
    background: #f3f8fb;
    color: #1f2937;
}

.dashboard-layout {
    display: flex;
    align-items: flex-start;
}

.profile-content {
    flex: 1;
    min-width: 0;
    padding: 22px 24px 40px;
}

.page-head {
    margin-bottom: 18px;
}

.page-heading {
    display: flex;
    align-items: center;
    gap: 14px;
}

.page-icon {
    display: grid;
    width: 52px;
    height: 52px;
    flex: 0 0 52px;
    place-items: center;
    border-radius: 14px;
    color: #1682b7;
    background: #e3f1fa;
    font-size: 1.35rem;
}

.page-title {
    margin: 0;
    color: #122d4a;
    font-size: clamp(1.5rem, 2.6vw, 1.85rem);
    font-weight: 800;
    letter-spacing: -.03em;
}

.page-subtitle {
    margin: 3px 0 0;
    color: #667b8e;
    font-size: .86rem;
}

.profile-grid {
    display: grid;
    grid-template-columns: minmax(0, 1.12fr) minmax(0, 1fr);
    gap: 18px;
    align-items: start;
    max-width: 1100px;
}

.profile-column {
    display: flex;
    min-width: 0;
    flex-direction: column;
    gap: 14px;
}

.profile-card {
    padding: 22px;
    border: 1px solid #e6edf2;
    border-radius: 16px;
    background: #fff;
    box-shadow: 0 8px 24px rgba(25, 58, 81, .055);
}

.profile-card-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    margin-bottom: 16px;
    padding-bottom: 13px;
    border-bottom: 1px solid #eef2f5;
}

.section-label {
    font-size: .62rem;
    font-weight: 800;
    letter-spacing: 1.1px;
    color: #8a9dae;
}

.profile-card-head h2,
.recommendations-head h2,
.recommend-modal-head h2 {
    margin: 3px 0 0;
    color: #1c3550;
    font-size: 1rem;
    font-weight: 800;
}

.profile-avatar {
    display: grid;
    width: 40px;
    height: 40px;
    flex: 0 0 40px;
    place-items: center;
    border-radius: 50%;
    color: #fff;
    background: #1682b7;
    font-size: 1rem;
    font-weight: 800;
}

.form-label {
    margin-bottom: 5px;
    color: #4e677b;
    font-size: .75rem;
    font-weight: 700;
}

.form-control {
    border-color: #dde8ef;
    background: #f8fbfd;
    color: #29445d;
    font-size: .84rem;
}

.form-control:read-only {
    background: #f8fbfd;
}

.form-control:focus {
    border-color: #9ecde4;
    background: #fff;
    box-shadow: 0 0 0 3px rgba(22, 130, 183, .1);
}

.profile-actions {
    margin-top: 18px;
}

.btn-back {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    border: 1px solid #cfe0ea;
    border-radius: 9px;
    padding: 8px 13px;
    color: #205c82;
    background: #fff;
    font-size: .78rem;
    font-weight: 700;
    text-decoration: none;
    transition: .18s ease;
}

.btn-back:hover {
    color: #fff;
    background: #1682b7;
    border-color: #1682b7;
}

.recommend-panel {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 15px 16px;
    border: 1px dashed #bcd9e8;
    border-radius: 14px;
    background: #f4fafd;
}

.recommend-icon {
    display: grid;
    width: 38px;
    height: 38px;
    flex: 0 0 38px;
    place-items: center;
    border-radius: 10px;
    color: #1682b7;
    background: #e3f1fa;
    font-size: 1rem;
}

.recommend-copy {
    min-width: 0;
}

.recommend-copy strong {
    display: block;
    color: #1c3550;
    font-size: .84rem;
    font-weight: 800;
}

.recommend-copy p {
    margin: 2px 0 0;
    color: #667b8e;
    font-size: .75rem;
    line-height: 1.4;
}

.btn-recommend {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    margin-left: auto;
    flex-shrink: 0;
    border: 0;
    border-radius: 9px;
    padding: 9px 14px;
    color: #fff;
    background: #1682b7;
    font-size: .78rem;
    font-weight: 700;
    transition: .18s ease;
}

.btn-recommend:hover {
    background: #126a94;
    box-shadow: 0 8px 18px rgba(22, 130, 183, .22);
}

.recommendations-card {
    min-width: 0;
    padding: 20px;
    border: 1px solid #e6edf2;
    border-radius: 16px;
    background: #fff;
    box-shadow: 0 8px 24px rgba(25, 58, 81, .055);
}

.recommendations-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding-bottom: 13px;
    border-bottom: 1px solid #eef2f5;
}

.count-pill {
    display: grid;
    min-width: 30px;
    height: 30px;
    padding: 0 8px;
    place-items: center;
    border-radius: 999px;
    color: #1682b7;
    background: #e3f1fa;
    font-size: .78rem;
    font-weight: 800;
}

.recommendations-summary {
    display: flex;
    gap: 16px;
    padding: 11px 0 4px;
    color: #667b8e;
    font-size: .72rem;
}

.recommendations-summary strong {
    margin-right: 3px;
    color: #1c3550;
    font-weight: 800;
}

.recommendations-table {
    margin-top: 8px;
    color: #4e677b;
    font-size: .78rem;
}

.recommendations-table thead th {
    padding: 7px 4px;
    border-bottom: 1px solid #eef2f5;
    color: #8a9dae;
    font-size: .6rem;
    font-weight: 800;
    letter-spacing: .8px;
    text-transform: uppercase;
    white-space: nowrap;
}

.recommendations-table tbody td {
    padding: 10px 4px;
    border-bottom: 1px solid #f2f6f9;
    vertical-align: middle;
}

.recommendations-table tbody tr:last-child td {
    border-bottom: 0;
}

.student-name {
    display: block;
    max-width: 160px;
    overflow: hidden;
    color: #1c3550;
    font-weight: 700;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.student-contact {
    display: block;
    max-width: 190px;
    overflow: hidden;
    color: #4e677b;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.student-phone {
    display: block;
    color: #8a9dae;
    font-size: .7rem;
}

.status-badge {
    display: inline-flex;
    align-items: center;
    border-radius: 999px;
    padding: 4px 9px;
    font-size: .64rem;
    font-weight: 800;
    white-space: nowrap;
}

.status-pending {
    color: #7a6524;
    background: #fbf3dd;
}

.status-registered {
    color: #205c82;
    background: #e3f1fa;
}

.status-subscribed {
    color: #1c6b49;
    background: #e1f5eb;
}

.table-state {
    display: flex;
    min-height: 150px;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 6px;
    padding: 18px;
    color: #8a9dae;
    font-size: .8rem;
    text-align: center;
}

.table-state.is-error {
    color: #b23b3b;
}

.table-state.is-empty i {
    color: #b7cad8;
    font-size: 1.8rem;
}

.table-state.is-empty strong {
    color: #4e677b;
    font-size: .82rem;
}

.table-state.is-empty span {
    max-width: 220px;
    font-size: .74rem;
    line-height: 1.45;
}

.spin {
    animation: spin 1s linear infinite;
}

@keyframes spin {
    to {
        transform: rotate(360deg);
    }
}

.recommend-overlay {
    position: fixed;
    z-index: 1080;
    inset: 0;
    display: grid;
    place-items: center;
    padding: 16px;
    background: rgba(9, 30, 47, .45);
}

.recommend-modal {
    width: min(440px, 100%);
    max-height: calc(100vh - 32px);
    overflow-y: auto;
    padding: 22px;
    border-radius: 16px;
    background: #fff;
    box-shadow: 0 24px 60px rgba(9, 30, 47, .28);
}

.recommend-modal-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
    padding-bottom: 14px;
    border-bottom: 1px solid #eef2f5;
}

.modal-close {
    display: grid;
    width: 30px;
    height: 30px;
    place-items: center;
    border: 0;
    border-radius: 8px;
    color: #667b8e;
    background: #f2f6f9;
    font-size: .78rem;
    transition: .18s ease;
}

.modal-close:hover {
    color: #1c3550;
    background: #e6eef4;
}

.modal-hint {
    margin: 14px 0;
    color: #667b8e;
    font-size: .78rem;
    line-height: 1.5;
}

.form-alert {
    margin-bottom: 14px;
    border: 1px solid #f1c9c9;
    border-radius: 8px;
    padding: 8px 10px;
    color: #a43434;
    background: #fdf2f2;
    font-size: .76rem;
}

.modal-actions {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
    margin-top: 18px;
}

.btn-cancel {
    border: 1px solid #dbe7ee;
    border-radius: 9px;
    padding: 9px 14px;
    color: #4e677b;
    background: #fff;
    font-size: .78rem;
    font-weight: 700;
}

.btn-cancel:hover {
    background: #f4f8fb;
}

.btn-send,
.btn-done {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    border: 0;
    border-radius: 9px;
    padding: 9px 16px;
    color: #fff;
    background: #1682b7;
    font-size: .78rem;
    font-weight: 700;
    transition: .18s ease;
}

.btn-send:hover:not(:disabled),
.btn-done:hover {
    background: #126a94;
}

.btn-send:disabled {
    opacity: .7;
}

.invite-success {
    padding: 18px 0 2px;
    text-align: center;
}

.success-icon {
    display: grid;
    width: 46px;
    height: 46px;
    margin: 0 auto 10px;
    place-items: center;
    border-radius: 50%;
    color: #1c6b49;
    background: #e1f5eb;
    font-size: 1.3rem;
}

.invite-success h3 {
    margin: 0 0 6px;
    color: #1c3550;
    font-size: .98rem;
    font-weight: 800;
}

.invite-success p {
    margin: 0 0 14px;
    color: #667b8e;
    font-size: .78rem;
    line-height: 1.5;
}

.invite-link-row {
    display: flex;
    gap: 7px;
    margin-bottom: 16px;
}

.invite-link-row .form-control {
    min-width: 0;
    font-size: .72rem;
}

.btn-copy {
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    gap: 5px;
    border: 1px solid #cfe0ea;
    border-radius: 8px;
    padding: 0 11px;
    color: #205c82;
    background: #f4fafd;
    font-size: .72rem;
    font-weight: 700;
}

.btn-copy:hover {
    color: #fff;
    background: #1682b7;
    border-color: #1682b7;
}

.btn-done {
    width: 100%;
    justify-content: center;
}

.modal-fade-enter-active,
.modal-fade-leave-active {
    transition: opacity .18s ease;
}

.modal-fade-enter-from,
.modal-fade-leave-to {
    opacity: 0;
}

@media (max-width: 992px) {
    .dashboard-layout {
        flex-direction: column;
    }

    .profile-content {
        padding: 18px 16px 32px;
    }

    .profile-grid {
        grid-template-columns: 1fr;
    }
}

@media (max-width: 576px) {
    .profile-card,
    .recommendations-card {
        padding: 18px;
    }

    .recommend-panel {
        align-items: flex-start;
        flex-wrap: wrap;
    }

    .btn-recommend {
        width: 100%;
        justify-content: center;
        margin-left: 0;
    }
}
</style>
