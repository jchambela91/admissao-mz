<script setup>
import { ref, computed, onMounted } from "vue";
import api from "../services/api.js";

// =====================================================
// ESTADO
// =====================================================

const contacts = ref([]);

const loading = ref(false);
const deleting = ref("");
const marking = ref("");

const error = ref("");
const success = ref("");

const search = ref("");
const filter = ref("all"); // all | unread | read

// =====================================================
// CARREGAR DADOS
// =====================================================

const loadData = async () => {
    loading.value = true;
    error.value = "";

    try {
        const response = await api.get("/contact");

        contacts.value =
            response.data.contacts || [];
    } catch (err) {
        console.error("Erro ao carregar contactos:", err);

        error.value =
            err.response?.data?.message ||
            "Não foi possível carregar as mensagens.";
    } finally {
        loading.value = false;
    }
};

// =====================================================
// FILTROS
// =====================================================

const filteredContacts = computed(() => {
    let items = contacts.value;

    if (filter.value === "unread") {
        items = items.filter(
            item => item.status !== "read"
        );
    }

    if (filter.value === "read") {
        items = items.filter(
            item => item.status === "read"
        );
    }

    const term = search.value.trim().toLowerCase();

    if (term) {
        items = items.filter(item =>
            String(item.name || "")
                .toLowerCase()
                .includes(term) ||
            String(item.email || "")
                .toLowerCase()
                .includes(term) ||
            String(item.subject || "")
                .toLowerCase()
                .includes(term) ||
            String(item.message || "")
                .toLowerCase()
                .includes(term)
        );
    }

    return items;
});

const unreadCount = computed(() =>
    contacts.value.filter(
        item => item.status !== "read"
    ).length
);

// =====================================================
// MARCAR COMO LIDA
// =====================================================

const markRead = async (contact) => {
    if (contact.status === "read") {
        return;
    }

    error.value = "";
    success.value = "";
    marking.value = contact.id;

    try {
        await api.patch(`/contact/${contact.id}/read`);

        contact.status = "read";
    } catch (err) {
        console.error("Erro ao marcar como lida:", err);

        error.value =
            err.response?.data?.message ||
            "Não foi possível marcar a mensagem como lida.";
    } finally {
        marking.value = "";
    }
};

// =====================================================
// REMOVER
// =====================================================

const removeContact = async (contact) => {
    const confirmed = window.confirm(
        `Remover a mensagem de "${contact.name}"?`
    );

    if (!confirmed) {
        return;
    }

    error.value = "";
    success.value = "";
    deleting.value = contact.id;

    try {
        const response = await api.delete(
            `/contact/${contact.id}`
        );

        success.value =
            response.data.message ||
            "Mensagem removida.";

        await loadData();
    } catch (err) {
        console.error("Erro ao remover mensagem:", err);

        error.value =
            err.response?.data?.message ||
            "Não foi possível remover a mensagem.";
    } finally {
        deleting.value = "";
    }
};

// =====================================================
// AUXILIARES
// =====================================================

const formatDate = (date) => {
    if (!date) return "—";

    return new Date(date).toLocaleString("pt-MZ", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    });
};

onMounted(loadData);
</script>

<template>
    <div class="contacts-page">

        <!-- CABEÇALHO -->
        <div
            class="d-flex flex-wrap justify-content-between
                align-items-center mb-4 gap-2"
        >
            <div>
                <h1 class="h3 fw-bold mb-1">
                    <i class="bi bi-envelope-paper me-2"></i>
                    Mensagens de contacto
                </h1>

                <small class="text-muted">
                    Mensagens enviadas pelo formulário do site
                </small>
            </div>

            <button
                type="button"
                class="btn btn-outline-primary"
                :disabled="loading"
                @click="loadData"
            >
                <span
                    v-if="loading"
                    class="spinner-border spinner-border-sm me-2"
                ></span>
                <i v-else class="bi bi-arrow-clockwise me-2"></i>
                Actualizar
            </button>
        </div>

        <!-- SUCESSO -->
        <div
            v-if="success"
            class="alert alert-success alert-dismissible fade show"
        >
            <i class="bi bi-check-circle me-2"></i>
            {{ success }}

            <button
                type="button"
                class="btn-close"
                @click="success = ''"
            ></button>
        </div>

        <!-- ERRO -->
        <div
            v-if="error"
            class="alert alert-danger alert-dismissible fade show"
        >
            <i class="bi bi-exclamation-triangle me-2"></i>
            {{ error }}

            <button
                type="button"
                class="btn-close"
                @click="error = ''"
            ></button>
        </div>

        <!-- FILTROS -->
        <div class="card border-0 shadow-sm mb-4">
            <div class="card-body">
                <div
                    class="row g-3 align-items-center"
                >
                    <div class="col-md-6">
                        <input
                            v-model="search"
                            type="search"
                            class="form-control"
                            placeholder="Pesquisar por nome, email, assunto ou mensagem..."
                        />
                    </div>

                    <div class="col-md-4">
                        <select
                            v-model="filter"
                            class="form-select"
                        >
                            <option value="all">
                                Todas as mensagens
                            </option>
                            <option value="unread">
                                Não lidas
                                ({{ unreadCount }})
                            </option>
                            <option value="read">
                                Lidas
                            </option>
                        </select>
                    </div>

                    <div class="col-md-2 text-md-end">
                        <span class="badge bg-primary fs-6">
                            {{ filteredContacts.length }}
                        </span>
                    </div>
                </div>
            </div>
        </div>

        <!-- LOADING -->
        <div
            v-if="loading && !contacts.length"
            class="text-center py-5"
        >
            <div
                class="spinner-border text-primary mb-3"
            ></div>
            <p class="text-muted">A carregar mensagens...</p>
        </div>

        <!-- VAZIO -->
        <div
            v-else-if="!filteredContacts.length"
            class="card border-0 shadow-sm"
        >
            <div class="card-body text-center py-5">
                <i
                    class="bi bi-inbox display-4
                        text-muted d-block mb-3"
                ></i>
                <p class="text-muted mb-0">
                    Nenhuma mensagem encontrada.
                </p>
            </div>
        </div>

        <!-- LISTA -->
        <div
            v-else
            class="d-flex flex-column gap-3"
        >
            <div
                v-for="contact in filteredContacts"
                :key="contact.id"
                class="card border-0 shadow-sm contact-card"
                :class="{
                    'unread': contact.status !== 'read'
                }"
            >
                <div class="card-body">

                    <div
                        class="d-flex flex-wrap
                            justify-content-between
                            align-items-start gap-2"
                    >
                        <div>
                            <div
                                class="d-flex align-items-center
                                    gap-2 flex-wrap"
                            >
                                <strong class="fs-6">
                                    {{ contact.name }}
                                </strong>

                                <span
                                    v-if="contact.status !== 'read'"
                                    class="badge bg-warning
                                        text-dark"
                                >
                                    Não lida
                                </span>

                                <span
                                    v-else
                                    class="badge bg-success"
                                >
                                    Lida
                                </span>
                            </div>

                            <small class="text-muted">
                                <i class="bi bi-envelope me-1"></i>
                                {{ contact.email }}
                            </small>
                        </div>

                        <small class="text-muted">
                            <i class="bi bi-clock me-1"></i>
                            {{ formatDate(
                                contact.createdAt
                            ) }}
                        </small>
                    </div>

                    <div
                        v-if="contact.subject"
                        class="mt-3"
                    >
                        <strong>
                            <i class="bi bi-tag me-1"></i>
                            {{ contact.subject }}
                        </strong>
                    </div>

                    <p class="contact-message mb-0 mt-2">
                        {{ contact.message }}
                    </p>

                    <div
                        class="d-flex flex-wrap gap-2 mt-3"
                    >
                        <button
                            v-if="contact.status !== 'read'"
                            type="button"
                            class="btn btn-sm btn-outline-success"
                            :disabled="
                                marking === contact.id
                            "
                            @click="markRead(contact)"
                        >
                            <span
                                v-if="marking === contact.id"
                                class="spinner-border
                                    spinner-border-sm me-1"
                            ></span>
                            <i
                                v-else
                                class="bi bi-check2 me-1"
                            ></i>
                            Marcar como lida
                        </button>

                        <a
                            :href="`mailto:${contact.email}`"
                            class="btn btn-sm btn-outline-primary"
                        >
                            <i class="bi bi-reply me-1"></i>
                            Responder por email
                        </a>

                        <button
                            type="button"
                            class="btn btn-sm btn-outline-danger"
                            :disabled="
                                deleting === contact.id
                            "
                            @click="removeContact(contact)"
                        >
                            <span
                                v-if="deleting === contact.id"
                                class="spinner-border
                                    spinner-border-sm me-1"
                            ></span>
                            <i
                                v-else
                                class="bi bi-trash me-1"
                            ></i>
                            Remover
                        </button>
                    </div>

                </div>
            </div>
        </div>

    </div>
</template>

<style scoped>

.contacts-page {
    padding: 20px;
}

.contact-card {
    border-radius: 14px;
    transition: 0.2s;
}

.contact-card.unread {
    border-left: 4px solid #ffc107;
}

.contact-card:hover {
    transform: translateY(-2px);
}

.contact-message {
    color: #495057;
    line-height: 1.6;
    white-space: pre-wrap;
    word-break: break-word;
}

</style>
