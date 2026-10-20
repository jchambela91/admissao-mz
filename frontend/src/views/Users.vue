<script setup>

 import {ref,onMounted,nextTick} from "vue";
import {Modal} from "bootstrap";
import api from "../services/api";


const users = ref([]);
const loading = ref(false);
const saving = ref(false);
const error = ref("");
const success = ref("");
const isEdit = ref(false);

const modalElement = ref(null);
let userModal = null;


const form = ref({
    id: null,
    name: "",
    email: "",
    password: "",
    role_id: "",
    status: true,
    photo: null
});


const previewPhoto = ref(null);

const getUserPhoto = (photo) => {
    if (!photo){return "/default.png";
    }
    return `${import.meta.env.VITE_API_BASE_URL}/uploads/${photo}`;
};



const handleImageError = (event) => {
    if (event.target.src.endsWith(
            "/default.png"
        )
    ) {
            return;
    }

    event.target.src =
        "/default.png";
};

const loadUsers = async () => {
    loading.value = true;
    error.value = "";
    try {
        const response =  await api.get("/users");
        users.value = response.data;
    } catch (err) {
        console.error(err);
        error.value = err.response?.data?.message || "Erro ao carregar usuários.";
    } finally {
        loading.value = false;
    }
};

const resetForm = () => {
    form.value = {
        id: null,
        name: "",
        email: "",
        password: "",
        role_id: "",
        status: true,
        photo: null
    };

    previewPhoto.value = null;
    error.value = "";

};

const openCreateModal = async () => {
    resetForm();
    isEdit.value = false;
    await nextTick();
    userModal.show();
};

const openEditModal = async (user) => {
    resetForm();
    isEdit.value = true;
    form.value = {
        id: user.id,
        name: user.name,
        email: user.email,
        password: "",
        role_id: user.role_id,
        status: Boolean(user.status),
        photo: null
    };


    if (user.photo){
        previewPhoto.value = getUserPhoto(user.photo);
    }
    await nextTick();
    userModal.show();

};

const handlePhoto = (event) => {
    const file = event.target.files[0];
    if (!file){return;}
    form.value.photo = file;
    previewPhoto.value = URL.createObjectURL(file);
};

const saveUser = async () => {
    saving.value = true;
    error.value = "";
    success.value = "";
    try {
        const formData = new FormData();
        formData.append("name",form.value.name);
        formData.append("email",form.value.email);
        formData.append("role_id",form.value.role_id);
        formData.append("status",form.value.status);
        if(form.value.password){
            formData.append("password",form.value.password);
        }
        if(form.value.photo){
            formData.append("photo",form.value.photo);
        }
        let response;
        if (isEdit.value){
             response = await api.put(`/users/${form.value.id}`,formData);
        }else{
            response = await api.post("/users",formData);
        }
        success.value = response.data.message;


        userModal.hide();
        await loadUsers();
        resetForm();

    }catch(err){
        console.error(err);
        error.value = err.response?.data?.message ||
            "Erro ao salvar usuário.";

    } finally{
        saving.value = false;
    }
};

const deleteUser = async (user) => {
    const confirmation = window.confirm(
            `Deseja realmente apagar o usuário "${user.name}"?`
        );
    if (!confirmation){
        return;
    }
    try{
        const response = await api.delete(`/users/${user.id}`);
        success.value = response.data.message;
        await loadUsers();
    } catch (err){
        console.error(err);
        error.value = err.response?.data?.message || "Erro ao apagar usuário.";
    }
};


onMounted(async () =>{
    userModal = new Modal(modalElement.value);
    await loadUsers();
});

</script>


<template>
    <div>
        <div class="d-flex justify-content-between align-items-center mb-4">
            <div>
                <h2 class="fw-bold mb-1">
                    Usuários
                </h2>

                <p class="text-muted mb-0">
                    Gestão dos usuários do sistema
                </p>

            </div>


            <button class="btn btn-primary" @click="openCreateModal">
                <i class="bi bi-person-plus-fill me-2"></i>
                Novo Usuário
            </button>
        </div>

        <div v-if="success" class="alert alert-success alert-dismissible fade show">
            <i class="bi bi-check-circle me-2"></i>{{ success }}
            <button type="button" class="btn-close" @click="success = ''"></button>
        </div>

        <div v-if="error && !userModal?._isShown" class="alert alert-danger">
            {{ error }}
        </div>

        <div class="card border-0 shadow-sm">
            <div class="card-header bg-white py-3">
                <h6 class="mb-0 fw-semibold">
                    <i class="bi bi-people me-2"></i>
                    Lista de Usuários
                </h6>
            </div>


            <div class="card-body p-0">
                <div v-if="loading" class="text-center py-5">
                    <div class="spinner-border text-primary"></div>
                    <div class="text-muted mt-2">
                        Carregando usuários...
                    </div>
                </div>


                <div v-else class="table-responsive">
                    <table class="table table-hover align-middle mb-0">

                        <thead class="table-light">
                            <tr>
                                <th class="ps-4">#</th>
                                <th>Usuário</th>
                                <th>Email</th>
                                <th>Nível</th>
                                <th>Estado</th>
                                <th class="text-center">Ações</th>
                            </tr>
                        </thead>
                        <tbody>

                            <tr v-for="user in users" :key="user.id">
                                <td class="ps-4">
                                    {{ user.id }}
                                </td>
                                <td>

                                    <div
                                        class="d-flex align-items-center"
                                    >

                                        <img
                                            :src="getUserPhoto(user.photo)"
                                            class="user-avatar me-3"
                                            :alt="user.name"
                                            @error="handleImageError"
                                        >


                                        <div>

                                            <div
                                                class="fw-semibold"
                                            >
                                                {{ user.name }}
                                            </div>

                                        </div>

                                    </div>

                                </td>


                                <td>

                                    {{ user.email }}

                                </td>


                                <td>

                                    <span
                                        v-if="user.role_id === 'Admin'"
                                        class="badge text-bg-danger"
                                    >
                                        Administrador
                                    </span>


                                    <span
                                        v-else-if="user.role_id === 'Student'"
                                        class="badge text-bg-warning"
                                    >
                                        Manager
                                    </span>


                                    <span
                                        v-else
                                        class="badge text-bg-primary"
                                    >
                                        Usuário
                                    </span>

                                </td>


                                <td>

                                    <span
                                        v-if="user.status"
                                        class="badge text-bg-success"
                                    >
                                        Ativo
                                    </span>


                                    <span
                                        v-else
                                        class="badge text-bg-secondary"
                                    >
                                        Inativo
                                    </span>

                                </td>


                                <td class="text-center">

                                    <button
                                        class="btn btn-sm btn-outline-primary me-2"
                                        title="Editar"
                                        @click="openEditModal(user)"
                                    >

                                        <i
                                            class="bi bi-pencil-square"
                                        ></i>

                                    </button>


                                    <button
                                        class="btn btn-sm btn-outline-danger"
                                        title="Apagar"
                                        @click="deleteUser(user)"
                                    >

                                        <i
                                            class="bi bi-trash"
                                        ></i>

                                    </button>

                                </td>

                            </tr>



                            <tr
                                v-if="users.length === 0"
                            >

                                <td
                                    colspan="6"
                                    class="text-center text-muted py-5"
                                >

                                    <i
                                        class="bi bi-people fs-1 d-block mb-2"
                                    ></i>

                                    Nenhum usuário cadastrado.

                                </td>

                            </tr>

                        </tbody>

                    </table>

                </div>

            </div>

        </div>



        <!-- ==================================================== -->
        <!-- MODAL -->
        <!-- ==================================================== -->

        <div
            ref="modalElement"
            class="modal fade"
            tabindex="-1"
        >

            <div
                class="modal-dialog modal-lg modal-dialog-centered"
            >

                <div class="modal-content border-0">

                    <div class="modal-header">

                        <h5 class="modal-title">

                            <i
                                :class="
                                    isEdit
                                        ? 'bi bi-pencil-square'
                                        : 'bi bi-person-plus-fill'
                                "
                                class="me-2"
                            ></i>


                            {{
                                isEdit
                                    ? "Editar Usuário"
                                    : "Novo Usuário"
                            }}

                        </h5>


                        <button
                            type="button"
                            class="btn-close"
                            data-bs-dismiss="modal"
                        ></button>

                    </div>



                    <form
                        @submit.prevent="saveUser"
                    >

                        <div class="modal-body">

                            <div
                                v-if="error"
                                class="alert alert-danger"
                            >
                                {{ error }}
                            </div>



                            <!-- FOTO -->

                            <div
                                class="text-center mb-4"
                            >

                                <img
                                    :src="
                                        previewPhoto ||
                                        '/default.png'
                                    "
                                    class="profile-preview"
                                    @error="handleImageError"
                                >


                                <div class="mt-3">

                                    <label
                                        class="btn btn-outline-secondary btn-sm"
                                    >

                                        <i
                                            class="bi bi-camera me-1"
                                        ></i>

                                        Selecionar foto


                                        <input
                                            type="file"
                                            class="d-none"
                                            accept="image/*"
                                            @change="handlePhoto"
                                        >

                                    </label>

                                </div>

                            </div>



                            <div class="row g-3">


                                <!-- NOME -->

                                <div class="col-md-6">

                                    <label
                                        class="form-label"
                                    >
                                        Nome
                                    </label>

                                    <input
                                        v-model="form.name"
                                        type="text"
                                        class="form-control"
                                        placeholder="Nome completo"
                                        required
                                    >

                                </div>



                                <!-- EMAIL -->

                                <div class="col-md-6">

                                    <label
                                        class="form-label"
                                    >
                                        Email
                                    </label>

                                    <input
                                        v-model="form.email"
                                        type="email"
                                        class="form-control"
                                        placeholder="usuario@email.com"
                                        required
                                    >

                                </div>



                                <!-- SENHA -->

                                <div class="col-md-6">

                                    <label
                                        class="form-label"
                                    >

                                        Senha

                                        <small
                                            v-if="isEdit"
                                            class="text-muted"
                                        >
                                            (opcional)
                                        </small>

                                    </label>

                                    <input
                                        v-model="form.password"
                                        type="password"
                                        class="form-control"
                                        :required="!isEdit"
                                        placeholder="Digite a senha"
                                    >

                                    <small
                                        v-if="isEdit"
                                        class="text-muted"
                                    >
                                        Deixe vazio para manter
                                        a senha atual.
                                    </small>

                                </div>



                                <!-- NÍVEL -->

                                <div class="col-md-6">

                                    <label
                                        class="form-label"
                                    >
                                        Nível
                                    </label>

                                    <select
                                        v-model="form.role_id"
                                        class="form-select"
                                        required
                                    >

                                        <option value="1">
                                            Administrador
                                        </option>


                                        <option value="2">
                                            Usuário
                                        </option>

                                    </select>

                                </div>



                                <!-- STATUS -->

                                <div class="col-md-6">

                                    <label
                                        class="form-label"
                                    >
                                        Estado
                                    </label>

                                    <select
                                        v-model="form.status"
                                        class="form-select"
                                    >

                                        <option :value="true">
                                            Ativo
                                        </option>

                                        <option :value="false">
                                            Inativo
                                        </option>

                                    </select>

                                </div>


                            </div>

                        </div>



                        <div class="modal-footer">

                            <button
                                type="button"
                                class="btn btn-light"
                                data-bs-dismiss="modal"
                            >
                                Cancelar
                            </button>


                            <button
                                type="submit"
                                class="btn btn-primary"
                                :disabled="saving"
                            >

                                <span
                                    v-if="saving"
                                    class="spinner-border spinner-border-sm me-2"
                                ></span>


                                <i
                                    v-else
                                    class="bi bi-check-circle me-2"
                                ></i>


                                {{
                                    saving
                                        ? "Salvando..."
                                        : "Salvar"
                                }}

                            </button>

                        </div>

                    </form>

                </div>

            </div>

        </div>

    </div>

</template>


<style scoped>

.user-avatar {
    width: 44px;
    height: 44px;

    object-fit: cover;

    border-radius: 50%;

    border: 2px solid #e9ecef;
}


.profile-preview {
    width: 110px;
    height: 110px;

    object-fit: cover;

    border-radius: 50%;

    border: 4px solid #fff;

    box-shadow:
        0 4px 15px
        rgba(0, 0, 0, .15);
}


.table th {
    white-space: nowrap;

    font-size: 13px;

    text-transform: uppercase;

    color: #6c757d;
}


.table td {
    vertical-align: middle;
}

</style>