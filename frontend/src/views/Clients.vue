<script setup>

import { ref, computed, onMounted } from "vue";
import { Modal } from "bootstrap";
import api from "../services/api";


/*
|--------------------------------------------------------------------------
| ESTADO
|--------------------------------------------------------------------------
*/

const clients = ref([]);

const loading = ref(false);

const saving = ref(false);

const errorMessage = ref("");

const successMessage = ref("");


/*
|--------------------------------------------------------------------------
| FORMULÁRIO
|--------------------------------------------------------------------------
*/

const form = ref({
    id: null,
    name: "",
    address: "",
    phone: "",
    email: "",
    profession: ""
});


/*
|--------------------------------------------------------------------------
| CLIENTE SELECIONADO
|--------------------------------------------------------------------------
*/

const selectedClient = ref(null);


/*
|--------------------------------------------------------------------------
| MODAIS
|--------------------------------------------------------------------------
*/

const clientModalElement = ref(null);

const deleteModalElement = ref(null);

let clientModal = null;

let deleteModal = null;


/*
|--------------------------------------------------------------------------
| MODO DO FORMULÁRIO
|--------------------------------------------------------------------------
*/

const isEditing = computed(() => {
    return form.value.id !== null;
});


/*
|--------------------------------------------------------------------------
| ESTATÍSTICAS
|--------------------------------------------------------------------------
*/

const totalClients = computed(() => {
    return clients.value.length;
});


/*
|--------------------------------------------------------------------------
| LIMPAR MENSAGENS
|--------------------------------------------------------------------------
*/

const clearMessages = () => {

    errorMessage.value = "";

    successMessage.value = "";

};


/*
|--------------------------------------------------------------------------
| RESETAR FORMULÁRIO
|--------------------------------------------------------------------------
*/

const resetForm = () => {

    form.value = {
        id: null,
        name: "",
        address: "",
        phone: "",
        email: "",
        profession: ""
    };

};


/*
|--------------------------------------------------------------------------
| CARREGAR CLIENTES
|--------------------------------------------------------------------------
*/

const loadClients = async () => {

    loading.value = true;

    clearMessages();

    try {

        const response = await api.get("/clients");

        /*
        | A API atual retorna diretamente:
        | [
        |   {...},
        |   {...}
        | ]
        */

        clients.value = Array.isArray(response.data)
            ? response.data
            : response.data.clients || [];

    } catch (error) {

        console.error("Erro ao carregar clientes:", error);

        errorMessage.value =
            error.response?.data?.message ||
            "Erro ao carregar clientes.";

    } finally {

        loading.value = false;

    }

};


/*
|--------------------------------------------------------------------------
| ABRIR MODAL - NOVO CLIENTE
|--------------------------------------------------------------------------
*/

const openCreateModal = () => {

    clearMessages();

    resetForm();

    clientModal.show();

};


/*
|--------------------------------------------------------------------------
| ABRIR MODAL - EDITAR
|--------------------------------------------------------------------------
*/

const openEditModal = (client) => {

    clearMessages();

    form.value = {
        id: client.id,
        name: client.name || "",
        address: client.address || "",
        phone: client.phone || "",
        email: client.email || "",
        profession: client.profession || ""
    };

    clientModal.show();

};


/*
|--------------------------------------------------------------------------
| GUARDAR CLIENTE
|--------------------------------------------------------------------------
*/

const saveClient = async () => {

    clearMessages();

    /*
    | Validação básica
    */

    if (
        !form.value.name.trim() ||
        !form.value.address.trim() ||
        !form.value.phone.trim()
    ) {

        errorMessage.value =
            "Nome, morada e contacto são obrigatórios.";

        return;

    }


    saving.value = true;


    try {

        /*
        | EDITAR
        */

        if (form.value.id) {

            const response = await api.put(
                `/clients/${form.value.id}`,
                {
                    name: form.value.name,
                    address: form.value.address,
                    phone: form.value.phone,
                    email: form.value.email || null,
                    profession: form.value.profession || null
                }
            );

            successMessage.value =
                response.data.message ||
                "Cliente atualizado com sucesso.";

        }

        /*
        | NOVO
        */

        else {

            const response = await api.post(
                "/clients",
                {
                    name: form.value.name,
                    address: form.value.address,
                    phone: form.value.phone,
                    email: form.value.email || null,
                    profession: form.value.profession || null
                }
            );

            successMessage.value =
                response.data.message ||
                "Cliente cadastrado com sucesso.";

        }


        /*
        | Fechar modal
        */

        clientModal.hide();


        /*
        | Limpar formulário
        */

        resetForm();


        /*
        | Atualizar tabela
        */

        await loadClients();


    } catch (error) {

        console.error("Erro ao salvar cliente:", error);

        errorMessage.value =
            error.response?.data?.message ||
            "Erro ao salvar cliente.";

    } finally {

        saving.value = false;

    }

};


/*
|--------------------------------------------------------------------------
| ABRIR CONFIRMAÇÃO DE ELIMINAÇÃO
|--------------------------------------------------------------------------
*/

const openDeleteModal = (client) => {

    selectedClient.value = client;

    deleteModal.show();

};


/*
|--------------------------------------------------------------------------
| ELIMINAR CLIENTE
|--------------------------------------------------------------------------
*/

const deleteClient = async () => {

    if (!selectedClient.value) {
        return;
    }


    try {

        await api.delete(
            `/clients/${selectedClient.value.id}`
        );


        deleteModal.hide();


        successMessage.value =
            "Cliente removido com sucesso.";


        selectedClient.value = null;


        await loadClients();


    } catch (error) {

        console.error("Erro ao eliminar cliente:", error);

        errorMessage.value =
            error.response?.data?.message ||
            "Erro ao eliminar cliente.";

    }

};


/*
|--------------------------------------------------------------------------
| INICIALIZAÇÃO
|--------------------------------------------------------------------------
*/

onMounted(() => {

    clientModal = new Modal(
        clientModalElement.value
    );

    deleteModal = new Modal(
        deleteModalElement.value
    );


    loadClients();

});

</script>


<template>

    <div class="container-fluid py-4">


        <!-- ========================================================= -->
        <!-- CABEÇALHO -->
        <!-- ========================================================= -->

        <div
            class="d-flex justify-content-between align-items-center mb-4"
        >

            <div>

                <h2 class="fw-bold mb-1">

                    <i class="bi bi-people me-2"></i>

                    Clientes

                </h2>

                <p class="text-muted mb-0">

                    Gestão dos clientes e estudantes da plataforma

                </p>

            </div>


            <button
                type="button"
                class="btn btn-primary btn-sm"
                @click="openCreateModal"
            >

                <i class="bi bi-plus-lg me-2"></i>

                Novo Cliente

            </button>

        </div>


        <!-- ========================================================= -->
        <!-- MENSAGEM DE SUCESSO -->
        <!-- ========================================================= -->

        <div
            v-if="successMessage"
            class="alert alert-success alert-dismissible fade show"
            role="alert"
        >

            <i class="bi bi-check-circle me-2"></i>

            {{ successMessage }}

            <button
                type="button"
                class="btn-close"
                @click="successMessage = ''"
            ></button>

        </div>


        <!-- ========================================================= -->
        <!-- MENSAGEM DE ERRO -->
        <!-- ========================================================= -->

        <div
            v-if="errorMessage"
            class="alert alert-danger alert-dismissible fade show"
            role="alert"
        >

            <i class="bi bi-exclamation-triangle me-2"></i>

            {{ errorMessage }}

            <button
                type="button"
                class="btn-close"
                @click="errorMessage = ''"
            ></button>

        </div>


        <!-- ========================================================= -->
        <!-- ESTATÍSTICA -->
        <!-- ========================================================= -->

        <div class="row mb-4">

            <div class="col-xl-3 col-md-6">

                <div class="card border-0 shadow-sm h-100">

                    <div class="card-body">

                        <div
                            class="d-flex justify-content-between align-items-center"
                        >

                            <div>

                                <small
                                    class="text-muted text-uppercase fw-semibold"
                                >
                                    Total de Clientes
                                </small>

                                <h3 class="fw-bold mb-0 mt-2">

                                    {{ totalClients }}

                                </h3>

                            </div>


                            <div
                                class="bg-primary bg-opacity-10 rounded-circle p-3"
                            >

                                <i
                                    class="bi bi-people fs-3 text-primary"
                                ></i>

                            </div>

                        </div>

                    </div>

                </div>

            </div>

        </div>


        <!-- ========================================================= -->
        <!-- TABELA -->
        <!-- ========================================================= -->

        <div class="card border-0 shadow-sm">

            <div class="card-header bg-white py-3">

                <div
                    class="d-flex justify-content-between align-items-center"
                >

                    <h5 class="mb-0 fw-bold">

                        Lista de Clientes

                    </h5>


                    <button
                        type="button"
                        class="btn btn-sm btn-outline-primary btn-sm"
                        @click="loadClients"
                        :disabled="loading"
                    >

                        <i class="bi bi-arrow-clockwise me-1"></i>

                        Atualizar

                    </button>

                </div>

            </div>


            <div class="card-body p-0">


                <!-- CARREGANDO -->

                <div
                    v-if="loading"
                    class="text-center py-5"
                >

                    <div
                        class="spinner-border text-primary"
                        role="status"
                    ></div>

                    <p class="text-muted mt-3 mb-0">

                        A carregar clientes...

                    </p>

                </div>


                <!-- TABELA -->

                <div
                    v-else
                    class="table-responsive"
                >

                    <table
                        class="table table-hover align-middle mb-0"
                    >

                        <thead class="table-light">

                            <tr>

                                <th class="px-4">
                                    #
                                </th>

                                <th>
                                    Nome
                                </th>

                                <th>
                                    Morada
                                </th>

                                <th>
                                    Contacto
                                </th>

                                <th>
                                    Email
                                </th>

                                <th>
                                    Profissão
                                </th>

                                <th class="text-end px-4">
                                    Ações
                                </th>

                            </tr>

                        </thead>


                        <tbody>


                            <!-- SEM CLIENTES -->

                            <tr
                                v-if="clients.length === 0"
                            >

                                <td
                                    colspan="7"
                                    class="text-center py-5"
                                >

                                    <i
                                        class="bi bi-people fs-1 text-muted"
                                    ></i>

                                    <p
                                        class="text-muted mt-3 mb-0"
                                    >

                                        Nenhum cliente cadastrado.

                                    </p>

                                </td>

                            </tr>


                            <!-- CLIENTES -->

                            <tr
                                v-for="(client,index) in clients"
                                :key="client.id"
                            >

                                <td class="px-4">

                                    {{ index + 1 }}

                                </td>


                                <td>

                                    <div class="fw-semibold">

                                        {{ client.name }}

                                    </div>

                                </td>


                                <td>

                                    {{ client.address }}

                                </td>


                                <td>

                                    <i
                                        class="bi bi-telephone me-1 text-muted"
                                    ></i>

                                    {{ client.phone }}

                                </td>


                                <td>

                                    <span
                                        v-if="client.email"
                                    >

                                        <i
                                            class="bi bi-envelope me-1 text-muted"
                                        ></i>

                                        {{ client.email }}

                                    </span>

                                    <span
                                        v-else
                                        class="text-muted"
                                    >

                                        —

                                    </span>

                                </td>


                                <td>

                                    <span
                                        v-if="client.profession"
                                        class="badge bg-light text-dark"
                                    >

                                        {{ client.profession }}

                                    </span>

                                    <span
                                        v-else
                                        class="text-muted"
                                    >

                                        —

                                    </span>

                                </td>


                                <td class="text-end px-4">

                                    <button
                                        type="button"
                                        class="btn btn-sm btn-outline-primary me-2"
                                        title="Editar"
                                        @click="openEditModal(client)"
                                    >

                                        <i class="bi bi-pencil"></i>

                                    </button>


                                    <button
                                        type="button"
                                        class="btn btn-sm btn-outline-danger"
                                        title="Eliminar"
                                        @click="openDeleteModal(client)"
                                    >

                                        <i class="bi bi-trash"></i>

                                    </button>

                                </td>

                            </tr>


                        </tbody>

                    </table>

                </div>

            </div>

        </div>


        <!-- ========================================================= -->
        <!-- MODAL CLIENTE -->
        <!-- ========================================================= -->

        <div
            ref="clientModalElement"
            class="modal fade"
            tabindex="-1"
            aria-hidden="true"
        >

            <div
                class="modal-dialog modal-lg modal-dialog-centered"
            >

                <div class="modal-content">


                    <div class="modal-header">

                        <h5 class="modal-title fw-bold">

                            <i class="bi bi-person-plus me-2"></i>

                            {{ isEditing
                                ? "Editar Cliente"
                                : "Novo Cliente"
                            }}

                        </h5>


                        <button
                            type="button"
                            class="btn-close"
                            data-bs-dismiss="modal"
                        ></button>

                    </div>


                    <form @submit.prevent="saveClient">

                        <div class="modal-body">

                            <div class="row g-3">


                                <!-- NOME -->

                                <div class="col-md-12">

                                    <label class="form-label">

                                        Nome completo
                                        <span class="text-danger">*</span>

                                    </label>

                                    <input
                                        v-model="form.name"
                                        type="text"
                                        class="form-control"
                                        placeholder="Digite o nome completo"
                                        required
                                    >

                                </div>


                                <!-- MORADA -->

                                <div class="col-md-12">

                                    <label class="form-label">

                                        Morada
                                        <span class="text-danger">*</span>

                                    </label>

                                    <input
                                        v-model="form.address"
                                        type="text"
                                        class="form-control"
                                        placeholder="Digite a morada"
                                        required
                                    >

                                </div>


                                <!-- CONTACTO -->

                                <div class="col-md-6">

                                    <label class="form-label">

                                        Contacto
                                        <span class="text-danger">*</span>

                                    </label>

                                    <input
                                        v-model="form.phone"
                                        type="tel"
                                        class="form-control"
                                        placeholder="Ex.: 84 000 0000"
                                        required
                                    >

                                </div>


                                <!-- EMAIL -->

                                <div class="col-md-6">

                                    <label class="form-label">

                                        Email

                                    </label>

                                    <input
                                        v-model="form.email"
                                        type="email"
                                        class="form-control"
                                        placeholder="cliente@email.com"
                                    >

                                </div>


                                <!-- PROFISSÃO -->

                                <div class="col-md-12">

                                    <label class="form-label">

                                        Profissão

                                    </label>

                                    <input
                                        v-model="form.profession"
                                        type="text"
                                        class="form-control"
                                        placeholder="Ex.: Estudante"
                                    >

                                </div>


                            </div>

                        </div>


                        <div class="modal-footer">

                            <button
                                type="button"
                                class="btn btn-secondary btn-sm"
                                data-bs-dismiss="modal"
                            >

                                Cancelar

                            </button>


                            <button
                                type="submit"
                                class="btn btn-primary btn-sm"
                                :disabled="saving"
                            >

                                <span
                                    v-if="saving"
                                    class="spinner-border spinner-border-sm me-2"
                                ></span>

                                <i
                                    v-else
                                    class="bi bi-check-lg me-2"
                                ></i>

                                {{ saving
                                    ? "A guardar..."
                                    : "Guardar Cliente"
                                }}

                            </button>

                        </div>

                    </form>

                </div>

            </div>

        </div>


        <!-- ========================================================= -->
        <!-- MODAL ELIMINAR -->
        <!-- ========================================================= -->

        <div
            ref="deleteModalElement"
            class="modal fade"
            tabindex="-1"
            aria-hidden="true"
        >

            <div
                class="modal-dialog modal-dialog-centered"
            >

                <div class="modal-content">


                    <div class="modal-header">

                        <h5 class="modal-title fw-bold text-danger">

                            <i class="bi bi-trash me-2"></i>

                            Eliminar Cliente

                        </h5>


                        <button
                            type="button"
                            class="btn-close"
                            data-bs-dismiss="modal"
                        ></button>

                    </div>


                    <div class="modal-body">

                        <p class="mb-2">

                            Tem certeza que deseja eliminar este cliente?

                        </p>


                        <div
                            v-if="selectedClient"
                            class="alert alert-light border"
                        >

                            <strong>

                                {{ selectedClient.name }}

                            </strong>

                            <br>

                            <small class="text-muted">

                                {{ selectedClient.phone }}

                            </small>

                        </div>


                        <div class="alert alert-warning mb-0">

                            <i
                                class="bi bi-exclamation-triangle me-2"
                            ></i>

                            Esta operação não poderá ser desfeita.

                        </div>

                    </div>


                    <div class="modal-footer">

                        <button
                            type="button"
                            class="btn btn-secondary"
                            data-bs-dismiss="modal"
                        >

                            Cancelar

                        </button>


                        <button
                            type="button"
                            class="btn btn-danger"
                            @click="deleteClient"
                        >

                            <i class="bi bi-trash me-2"></i>

                            Eliminar

                        </button>

                    </div>

                </div>

            </div>

        </div>


    </div>

</template>

