<script setup>
import { ref, onMounted, nextTick } from "vue";
import { Modal } from "bootstrap";
import api from "../services/api";


// ======================================================
// STATE
// ======================================================

const courses = ref([]);
const universities = ref([]);

const loading = ref(false);
const loadingUniversities = ref(false);
const saving = ref(false);

const error = ref("");
const success = ref("");

const isEdit = ref(false);

const modalElement = ref(null);
let courseModal = null;


// ======================================================
// FORM
// ======================================================

const faculties = ref([]);

const form = ref({
    id: null,
    university_id: "",
    faculty_id: "",
    name: "",
    short_name: "",
    slug: "",
    description: "",
    status: true
});


// ======================================================
// LOAD UNIVERSITIES
// ======================================================

const loadUniversities = async () => {

    loadingUniversities.value = true;

    try {

        const response =
            await api.get("/universities");

        universities.value =
            response.data.universities ||
            response.data ||
            [];

    } catch (err) {

        console.error(
            "Erro ao carregar universidades:",
            err
        );

        error.value =
            err.response?.data?.message ||
            "Erro ao carregar universidades.";

    } finally {

        loadingUniversities.value = false;

    }

};


// ======================================================
// LOAD FACULTIES
// ======================================================

const loadFaculties = async () => {

    try {

        const response =
            await api.get("/faculties");

        faculties.value =
            response.data.faculties ||
            response.data ||
            [];

    } catch (err) {

        console.error(
            "Erro ao carregar faculdades:",
            err
        );

    }

};


const facultiesOfSelectedUniversity = () => {

    if (!form.value.university_id) {
        return [];
    }

    return faculties.value.filter(
        (faculty) =>
            String(faculty.university_id) ===
            String(form.value.university_id)
    );

};


// ======================================================
// LOAD COURSES
// ======================================================

const loadCourses = async () => {
    loading.value = true;
    error.value = "";

    try {

        const response =
            await api.get("/courses");

        courses.value =
            response.data.courses ||
            response.data ||
            [];

    } catch (err) {

        console.error(
            "Erro ao carregar cursos:",
            err
        );

        error.value =
            err.response?.data?.message ||
            "Erro ao carregar cursos.";

    } finally {

        loading.value = false;

    }

};


// ======================================================
// RESET FORM
// ======================================================

const resetForm = () => {
    form.value = {
        id: null,
        university_id: "",
        faculty_id: "",
        name: "",
        short_name: "",
        slug: "",
        description: "",
        status: true
    };

    error.value = "";

};


// ======================================================
// GENERATE SLUG
// ======================================================

const generateSlug = () => {

    if (isEdit.value) {
        return;
    }

    form.value.slug =
        form.value.name
            .toLowerCase()
            .normalize("NFD")
            .replace(
                /[\u0300-\u036f]/g,
                ""
            )
            .replace(
                /[^a-z0-9]+/g,
                "-"
            )
            .replace(
                /^-+|-+$/g,
                ""
            );

};


// ======================================================
// OPEN CREATE MODAL
// ======================================================

const openCreateModal = async () => {
    resetForm();
    isEdit.value = false;

    await nextTick();

    courseModal.show();

};


// ======================================================
// OPEN EDIT MODAL
// ======================================================

const openEditModal = async (course) => {
    resetForm();
    isEdit.value = true;
    form.value = {
        id: course.id,

        university_id:
            course.university_id ||
            course.university?.id ||
            "",

        faculty_id:
            course.faculty_id ||
            course.faculty?.id ||
            "",

        name:
            course.name ||
            "",

        short_name:
            course.short_name ||
            "",

        slug:
            course.slug ||
            "",

        description:
            course.description ||
            "",

        status:
            Boolean(course.status)
    };

    await nextTick();

    courseModal.show();

};


// ======================================================
// SAVE COURSE
// ======================================================

const saveCourse = async () => {
    saving.value = true;

    error.value = "";
    success.value = "";

    try {

        if (!form.value.university_id) {

            error.value =
                "Selecione uma universidade.";

            saving.value = false;

            return;

        }


        if (!form.value.name.trim()) {

            error.value =
                "Informe o nome do curso.";

            saving.value = false;

            return;

        }


        if (!form.value.slug.trim()) {

            error.value =
                "Informe o slug do curso.";

            saving.value = false;

            return;

        }


        const payload = {

            university_id:
                Number(
                    form.value.university_id
                ),

            faculty_id:
                form.value.faculty_id
                    ? Number(
                        form.value.faculty_id
                    )
                    : null,

            name:
                form.value.name.trim(),

            short_name:
                form.value.short_name?.trim() ||
                null,

            slug:
                form.value.slug.trim(),

            description:
                form.value.description?.trim() ||
                null,

            status:
                Boolean(
                    form.value.status
                )
        };


        let response;


        if (isEdit.value) {

            response =
                await api.put(
                    `/courses/${form.value.id}`,
                    payload
                );

        } else {

            response =
                await api.post(
                    "/courses",
                    payload
                );

        }


        success.value =
            response.data.message ||
            (
                isEdit.value
                    ? "Curso atualizado com sucesso."
                    : "Curso cadastrado com sucesso."
            );


        courseModal.hide();

        resetForm();

        await loadCourses();


    } catch (err) {

        console.error(
            "Erro ao salvar curso:",
            err
        );

        error.value =
            err.response?.data?.message ||
            "Erro ao salvar curso.";

    } finally {

        saving.value = false;

    }

};


// ======================================================
// DELETE COURSE
// ======================================================

const deleteCourse = async (course) => {

    const confirmation =
        window.confirm(
            `Deseja realmente apagar o curso "${course.name}"?`
        );


    if (!confirmation) {
        return;
    }


    error.value = "";
    success.value = "";


    try {

        const response =
            await api.delete(
                `/courses/${course.id}`
            );


        success.value =
            response.data.message ||
            "Curso apagado com sucesso.";


        await loadCourses();


    } catch (err) {

        console.error(
            "Erro ao apagar curso:",
            err
        );

        error.value =
            err.response?.data?.message ||
            "Erro ao apagar curso.";

    }

};


// ======================================================
// UNIVERSITY NAME
// ======================================================

const getUniversityName = (course) => {

    return (
        course.university?.short_name ||
        course.university?.name ||
        "—"
    );

};


// ======================================================
// MOUNT
// ======================================================

onMounted(async () => {

    courseModal =
        new Modal(
            modalElement.value
        );

    await Promise.all([
        loadCourses(),
        loadUniversities(),
        loadFaculties()
    ]);

});

</script>

<template>


<div>

    <!-- ================================================== -->
    <!-- HEADER -->
    <!-- ================================================== -->

    <div
        class="d-flex justify-content-between align-items-center mb-4"
    >

        <div>

            <h2 class="fw-bold mb-1">
                Cursos
            </h2>

            <p class="text-muted mb-0">
                Gestão dos cursos disponíveis nas universidades
            </p>

        </div>


        <button
            type="button"
            class="btn btn-primary"
            @click="openCreateModal"
        >

            <i
                class="bi bi-journal-plus me-2"
            ></i>

            Novo Curso

        </button>

    </div>


    <!-- ================================================== -->
    <!-- SUCCESS -->
    <!-- ================================================== -->

    <div
        v-if="success"
        class="alert alert-success alert-dismissible fade show"
    >

        <i
            class="bi bi-check-circle me-2"
        ></i>

        {{ success }}

        <button
            type="button"
            class="btn-close"
            @click="success = ''"
        ></button>

    </div>


    <!-- ================================================== -->
    <!-- ERROR -->
    <!-- ================================================== -->

    <div
        v-if="error && !courseModal?._isShown"
        class="alert alert-danger"
    >

        <i
            class="bi bi-exclamation-triangle me-2"
        ></i>

        {{ error }}

    </div>


    <!-- ================================================== -->
    <!-- CARD -->
    <!-- ================================================== -->

    <div class="card border-0 shadow-sm">

        <div class="card-header bg-white py-3">

            <div
                class="d-flex justify-content-between align-items-center"
            >

                <h6 class="mb-0 fw-semibold">

                    <i
                        class="bi bi-journal-bookmark me-2"
                    ></i>

                    Lista de Cursos

                </h6>


                <span
                    class="badge text-bg-light border"
                >

                    {{ courses.length }}
                    curso(s)

                </span>

            </div>

        </div>


        <div class="card-body p-0">


            <!-- ================================================== -->
            <!-- LOADING -->
            <!-- ================================================== -->

            <div
                v-if="loading"
                class="text-center py-5"
            >

                <div
                    class="spinner-border text-primary"
                ></div>

                <div
                    class="text-muted mt-2"
                >

                    Carregando cursos...

                </div>

            </div>


            <!-- ================================================== -->
            <!-- EMPTY -->
            <!-- ================================================== -->

            <div
                v-else-if="courses.length === 0"
                class="text-center py-5"
            >

                <i
                    class="bi bi-journal-x fs-1 text-muted"
                ></i>

                <h6 class="mt-3">
                    Nenhum curso encontrado
                </h6>

                <p class="text-muted mb-3">
                    Ainda não existem cursos cadastrados.
                </p>

                <button
                    type="button"
                    class="btn btn-primary"
                    @click="openCreateModal"
                >

                    <i
                        class="bi bi-plus-lg me-2"
                    ></i>

                    Cadastrar primeiro curso

                </button>

            </div>


            <!-- ================================================== -->
            <!-- TABLE -->
            <!-- ================================================== -->

            <div
                v-else
                class="table-responsive"
            >

                <table
                    class="table table-hover align-middle mb-0"
                >

                    <thead class="table-light">

                        <tr>

                            <th class="ps-4">
                                #
                            </th>

                            <th>
                                Curso
                            </th>

                            <th>
                                Universidade
                            </th>

                            <th>
                                Faculdade
                            </th>

                            <th>
                                Slug
                            </th>

                            <th>
                                Disciplinas
                            </th>

                            <th>
                                Estado
                            </th>

                            <th
                                class="text-center"
                            >
                                Ações
                            </th>

                        </tr>

                    </thead>


                    <tbody>

                        <tr
                            v-for="course in courses"
                            :key="course.id"
                        >

                            <!-- ID -->

                            <td
                                class="ps-4 text-muted"
                            >

                                {{ course.id }}

                            </td>


                            <!-- COURSE -->

                            <td>

                                <div
                                    class="d-flex align-items-center"
                                >

                                    <div
                                        class="course-icon me-3"
                                    >

                                        <i
                                            class="bi bi-journal-text"
                                        ></i>

                                    </div>


                                    <div>

                                        <div
                                            class="fw-semibold"
                                        >

                                            {{ course.name }}

                                        </div>


                                        <small
                                            v-if="course.short_name"
                                            class="text-muted"
                                        >

                                            {{ course.short_name }}

                                        </small>

                                    </div>

                                </div>

                            </td>


                            <!-- UNIVERSITY -->

                            <td>

                                <span
                                    class="badge text-bg-light border"
                                >

                                    {{
                                        getUniversityName(
                                            course
                                        )
                                    }}

                                </span>

                            </td>


                            <!-- FACULTY -->

                            <td>

                                <span
                                    v-if="course.faculty"
                                    class="badge text-bg-light border"
                                >

                                    {{ course.faculty.name }}

                                </span>

                                <span
                                    v-else
                                    class="text-muted"
                                >

                                    —

                                </span>

                            </td>


                            <!-- SLUG -->

                            <td>

                                <code>
                                    {{ course.slug }}
                                </code>

                            </td>


                            <!-- SUBJECTS -->

                            <td>

                                <span
                                    v-if="
                                        course.subjects &&
                                        course.subjects.length
                                    "
                                    class="badge text-bg-light border"
                                >

                                    {{
                                        course.subjects.length
                                    }}

                                    disciplina(s)

                                </span>

                                <span
                                    v-else
                                    class="text-muted"
                                >

                                    Nenhuma

                                </span>

                            </td>


                            <!-- STATUS -->

                            <td>

                                <span
                                    v-if="course.status"
                                    class="badge text-bg-success"
                                >

                                    <i
                                        class="bi bi-check-circle me-1"
                                    ></i>

                                    Ativo

                                </span>


                                <span
                                    v-else
                                    class="badge text-bg-secondary"
                                >

                                    <i
                                        class="bi bi-x-circle me-1"
                                    ></i>

                                    Inativo

                                </span>

                            </td>


                            <!-- ACTIONS -->

                            <td
                                class="text-center"
                            >

                                <div
                                    class="btn-group"
                                    role="group"
                                >

                                    <button
                                        type="button"
                                        class="btn btn-sm btn-outline-primary"
                                        title="Editar"
                                        @click="
                                            openEditModal(
                                                course
                                            )
                                        "
                                    >

                                        <i
                                            class="bi bi-pencil"
                                        ></i>

                                    </button>


                                    <button
                                        type="button"
                                        class="btn btn-sm btn-outline-danger"
                                        title="Excluir"
                                        @click="
                                            deleteCourse(
                                                course
                                            )
                                        "
                                    >

                                        <i
                                            class="bi bi-trash"
                                        ></i>

                                    </button>

                                </div>

                            </td>

                        </tr>

                    </tbody>

                </table>

            </div>

        </div>

    </div>


    <!-- ================================================== -->
    <!-- MODAL -->
    <!-- ================================================== -->

    <div
        ref="modalElement"
        class="modal fade"
        tabindex="-1"
        aria-hidden="true"
    >

        <div
            class="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable"
        >

            <div class="modal-content">


                <!-- ================================================== -->
                <!-- MODAL HEADER -->
                <!-- ================================================== -->

                <div
                    class="modal-header"
                >

                    <div>

                        <h5
                            class="modal-title fw-bold"
                        >

                            <i
                                :class="
                                    isEdit
                                        ? 'bi bi-pencil-square'
                                        : 'bi bi-journal-plus'
                                "
                                class="me-2"
                            ></i>

                            {{
                                isEdit
                                    ? "Editar Curso"
                                    : "Novo Curso"
                            }}

                        </h5>


                        <small
                            class="text-muted"
                        >

                            {{
                                isEdit
                                    ? "Atualize os dados do curso."
                                    : "Preencha os dados para cadastrar um novo curso."
                            }}

                        </small>

                    </div>


                    <button
                        type="button"
                        class="btn-close"
                        data-bs-dismiss="modal"
                        :disabled="saving"
                    ></button>

                </div>


                <!-- ================================================== -->
                <!-- MODAL BODY -->
                <!-- ================================================== -->

                <form
                    @submit.prevent="saveCourse"
                >

                    <div
                        class="modal-body"
                    >

                        <!-- ERROR INSIDE MODAL -->

                        <div
                            v-if="error"
                            class="alert alert-danger"
                        >

                            <i
                                class="bi bi-exclamation-triangle me-2"
                            ></i>

                            {{ error }}

                        </div>


                        <div
                            class="row g-3"
                        >


                            <!-- ================================================== -->
                            <!-- UNIVERSITY -->
                            <!-- ================================================== -->

                            <div
                                class="col-12"
                            >

                                <label
                                    class="form-label fw-semibold"
                                >

                                    Universidade

                                    <span
                                        class="text-danger"
                                    >
                                        *
                                    </span>

                                </label>


                                <select
                                    v-model="form.university_id"
                                    class="form-select"
                                    required
                                    :disabled="
                                        loadingUniversities ||
                                        saving
                                    "
                                    @change="form.faculty_id = ''"
                                >

                                    <option
                                        value=""
                                        disabled
                                    >

                                        {{
                                            loadingUniversities
                                                ? "Carregando universidades..."
                                                : "Selecione uma universidade"
                                        }}

                                    </option>


                                    <option
                                        v-for="university in universities"
                                        :key="university.id"
                                        :value="university.id"
                                    >

                                        {{
                                            university.short_name
                                                ? `${university.short_name} — ${university.name}`
                                                : university.name
                                        }}

                                    </option>

                                </select>

                            </div>


                            <!-- ================================================== -->
                            <!-- FACULTY -->
                            <!-- ================================================== -->

                            <div
                                class="col-12"
                            >

                                <label
                                    class="form-label fw-semibold"
                                >

                                    Faculdade

                                </label>


                                <select
                                    v-model="form.faculty_id"
                                    class="form-select"
                                    :disabled="saving || !form.university_id"
                                >

                                    <option value="">
                                        Sem faculdade
                                    </option>


                                    <option
                                        v-for="faculty in facultiesOfSelectedUniversity()"
                                        :key="faculty.id"
                                        :value="faculty.id"
                                    >

                                        {{ faculty.name }}

                                    </option>

                                </select>

                                <small
                                    v-if="!form.university_id"
                                    class="text-muted"
                                >

                                   Seleccione primeiro a universidade.

                                </small>

                            </div>


                            <!-- ================================================== -->
                            <!-- NAME -->
                            <!-- ================================================== -->

                            <div
                                class="col-md-8"
                            >

                                <label
                                    class="form-label fw-semibold"
                                >

                                    Nome do Curso

                                    <span
                                        class="text-danger"
                                    >
                                        *
                                    </span>

                                </label>


                                <input
                                    v-model="form.name"
                                    type="text"
                                    class="form-control"
                                    placeholder="Ex.: Engenharia Informática"
                                    required
                                    :disabled="saving"
                                    @input="generateSlug"
                                />

                            </div>


                            <!-- ================================================== -->
                            <!-- SHORT NAME -->
                            <!-- ================================================== -->

                            <div
                                class="col-md-4"
                            >

                                <label
                                    class="form-label fw-semibold"
                                >

                                    Sigla

                                </label>


                                <input
                                    v-model="form.short_name"
                                    type="text"
                                    class="form-control"
                                    placeholder="Ex.: EI"
                                    :disabled="saving"
                                />

                            </div>


                            <!-- ================================================== -->
                            <!-- SLUG -->
                            <!-- ================================================== -->

                            <div
                                class="col-md-8"
                            >

                                <label
                                    class="form-label fw-semibold"
                                >

                                    Slug

                                    <span
                                        class="text-danger"
                                    >
                                        *
                                    </span>

                                </label>


                                <div
                                    class="input-group"
                                >

                                    <span
                                        class="input-group-text"
                                    >

                                        <i
                                            class="bi bi-link-45deg"
                                        ></i>

                                    </span>


                                    <input
                                        v-model="form.slug"
                                        type="text"
                                        class="form-control"
                                        placeholder="engenharia-informatica"
                                        required
                                        :disabled="saving"
                                    />

                                </div>


                                <small
                                    class="text-muted"
                                >

                                    Identificador usado nas URLs do curso.

                                </small>

                            </div>


                            <!-- ================================================== -->
                            <!-- STATUS -->
                            <!-- ================================================== -->

                            <div
                                class="col-md-4"
                            >

                                <label
                                    class="form-label fw-semibold d-block"
                                >

                                    Estado

                                </label>


                                <div
                                    class="form-check form-switch mt-2"
                                >

                                    <input
                                        id="courseStatus"
                                        v-model="form.status"
                                        class="form-check-input"
                                        type="checkbox"
                                        :disabled="saving"
                                    />


                                    <label
                                        class="form-check-label"
                                        for="courseStatus"
                                    >

                                        {{
                                            form.status
                                                ? "Ativo"
                                                : "Inativo"
                                        }}

                                    </label>

                                </div>

                            </div>


                            <!-- ================================================== -->
                            <!-- DESCRIPTION -->
                            <!-- ================================================== -->

                            <div
                                class="col-12"
                            >

                                <label
                                    class="form-label fw-semibold"
                                >

                                    Descrição

                                </label>


                                <textarea
                                    v-model="form.description"
                                    class="form-control"
                                    rows="4"
                                    placeholder="Breve descrição do curso..."
                                    :disabled="saving"
                                ></textarea>

                            </div>

                        </div>

                    </div>


                    <!-- ================================================== -->
                    <!-- MODAL FOOTER -->
                    <!-- ================================================== -->

                    <div
                        class="modal-footer bg-light"
                    >

                        <button
                            type="button"
                            class="btn btn-outline-secondary"
                            data-bs-dismiss="modal"
                            :disabled="saving"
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
                                :class="
                                    isEdit
                                        ? 'bi bi-check-lg'
                                        : 'bi bi-plus-lg'
                                "
                                class="me-2"
                            ></i>


                            {{
                                saving
                                    ? "Salvando..."
                                    : isEdit
                                        ? "Salvar Alterações"
                                        : "Cadastrar Curso"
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

.course-icon {

    width: 42px;
    height: 42px;

    display: flex;
    align-items: center;
    justify-content: center;

    border-radius: 10px;

    background:
        var(--bs-primary-bg-subtle);

    color:
        var(--bs-primary);

    font-size: 1.2rem;

}


.table > :not(caption) > * > * {

    padding-top: 0.9rem;
    padding-bottom: 0.9rem;

}


code {

    font-size: 0.85rem;

}

</style>
