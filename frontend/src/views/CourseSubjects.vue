 <template>
    <div class="container-fluid py-4">

        <!-- ===================================================== -->
        <!-- CABEÇALHO -->
        <!-- ===================================================== -->

        <div class="d-flex justify-content-between align-items-center mb-4">
            <div>
                <h3 class="mb-1">
                    <i class="bi bi-link-45deg me-2"></i>
                    Disciplinas dos Cursos
                </h3>

                <p class="text-muted mb-0">
                    Associe disciplinas aos respectivos cursos.
                </p>
            </div>
        </div>


        <!-- ===================================================== -->
        <!-- MENSAGEM DE ERRO -->
        <!-- ===================================================== -->

        <div
            v-if="error"
            class="alert alert-danger alert-dismissible fade show"
            role="alert"
        >
            <i class="bi bi-exclamation-triangle me-2"></i>

            {{ error }}

            <button
                type="button"
                class="btn-close"
                @click="error = ''"
            ></button>
        </div>


        <!-- ===================================================== -->
        <!-- FILTROS -->
        <!-- ===================================================== -->

        <div class="card shadow-sm mb-4">

            <div class="card-body">

                <div class="row g-3">

                    <!-- UNIVERSIDADE -->

                    <div class="col-md-6">

                        <label class="form-label fw-semibold">
                            Universidade
                        </label>

                        <select
                            v-model="selectedUniversity"
                            class="form-select"
                            @change="handleUniversityChange"
                        >

                            <option value="">
                                Selecionar universidade
                            </option>

                            <option
                                v-for="university in universities"
                                :key="university.id"
                                :value="university.id"
                            >
                                {{ university.name }}
                            </option>

                        </select>

                    </div>


                    <!-- CURSO -->

                    <div class="col-md-6">

                        <label class="form-label fw-semibold">
                            Curso
                        </label>

                        <select
                            v-model="selectedCourse"
                            class="form-select"
                            :disabled="
                                !selectedUniversity ||
                                loadingCourses
                            "
                            @change="loadCourseSubjects"
                        >

                            <option value="">
                                {{
                                    loadingCourses
                                        ? "Carregando cursos..."
                                        : "Selecionar curso"
                                }}
                            </option>

                            <option
                                v-for="course in courses"
                                :key="course.id"
                                :value="course.id"
                            >
                                {{ course.name }}
                            </option>

                        </select>

                    </div>

                </div>

            </div>

        </div>


        <!-- ===================================================== -->
        <!-- ÁREA DO CURSO -->
        <!-- ===================================================== -->

        <div
            v-if="selectedCourse"
            class="card shadow-sm"
        >

            <!-- CABEÇALHO -->

            <div
                class="card-header bg-white d-flex justify-content-between align-items-center"
            >

                <div>

                    <h5 class="mb-1">

                        <i class="bi bi-book me-2"></i>

                        Disciplinas do Curso

                    </h5>

                    <small class="text-muted">
                        {{ selectedCourseName }}
                    </small>

                </div>


                <button
                    type="button"
                    class="btn btn-primary"
                    @click="openCreateModal"
                >

                    <i class="bi bi-plus-lg me-1"></i>

                    Adicionar Disciplina

                </button>

            </div>


            <!-- LOADING -->

            <div
                v-if="loadingSubjects"
                class="text-center py-5"
            >

                <div
                    class="spinner-border text-primary"
                    role="status"
                ></div>

                <p class="mt-2 text-muted mb-0">
                    Carregando disciplinas...
                </p>

            </div>


            <!-- TABELA -->

            <div
                v-else-if="courseSubjects.length"
                class="table-responsive"
            >

                <table class="table table-hover align-middle mb-0">

                    <thead class="table-light">

                        <tr>

                            <th>
                                #
                            </th>

                            <th>
                                Disciplina
                            </th>

                            <th>
                                Slug
                            </th>

                            <th class="text-center">
                                Obrigatória
                            </th>

                            <th class="text-end">
                                Ações
                            </th>

                        </tr>

                    </thead>


                    <tbody>

                        <tr
                            v-for="(item, index) in courseSubjects"
                            :key="item.id"
                        >

                            <td>
                                {{ index + 1 }}
                            </td>


                            <td>

                                <div class="fw-semibold">
                                    {{ item.subject?.name || item.name || "—" }}
                                </div>

                            </td>


                            <td>

                                <span class="text-muted">

                                    {{
                                        item.subject?.slug ||
                                        item.slug ||
                                        "—"
                                    }}

                                </span>

                            </td>


                            <td class="text-center">

                                <span
                                    v-if="item.required"
                                    class="badge bg-success"
                                >
                                    Obrigatória
                                </span>

                                <span
                                    v-else
                                    class="badge bg-secondary"
                                >
                                    Opcional
                                </span>

                            </td>


                            <td class="text-end">

                                <!-- EDITAR -->

                                <button
                                    type="button"
                                    class="btn btn-sm btn-outline-primary me-2"
                                    title="Alterar obrigatoriedade"
                                    @click="openEditModal(item)"
                                >

                                    <i class="bi bi-pencil"></i>

                                </button>


                                <!-- REMOVER -->

                                <button
                                    type="button"
                                    class="btn btn-sm btn-outline-danger"
                                    title="Remover"
                                    @click="removeAssociation(item)"
                                >

                                    <i class="bi bi-trash"></i>

                                </button>

                            </td>

                        </tr>

                    </tbody>

                </table>

            </div>


            <!-- SEM DISCIPLINAS -->

            <div
                v-else
                class="text-center py-5"
            >

                <i
                    class="bi bi-journal-x display-5 text-muted"
                ></i>

                <h5 class="mt-3">
                    Nenhuma disciplina associada
                </h5>

                <p class="text-muted">
                    Este curso ainda não possui disciplinas associadas.
                </p>

                <button
                    type="button"
                    class="btn btn-primary"
                    @click="openCreateModal"
                >

                    <i class="bi bi-plus-lg me-1"></i>

                    Adicionar primeira disciplina

                </button>

            </div>

        </div>


        <!-- ===================================================== -->
        <!-- AVISO ANTES DE SELECIONAR CURSO -->
        <!-- ===================================================== -->

        <div
            v-else
            class="card shadow-sm"
        >

            <div class="card-body text-center py-5">

                <i
                    class="bi bi-arrow-up-circle display-5 text-muted"
                ></i>

                <h5 class="mt-3">
                    Selecione um curso
                </h5>

                <p class="text-muted mb-0">
                    Escolha uma universidade e um curso para
                    gerenciar as suas disciplinas.
                </p>

            </div>

        </div>


        <!-- ===================================================== -->
        <!-- MODAL -->
        <!-- ===================================================== -->

        <div
            ref="modalElement"
            class="modal fade"
            id="courseSubjectModal"
            tabindex="-1"
            aria-hidden="true"
        >

            <div class="modal-dialog">

                <div class="modal-content">


                    <!-- HEADER -->

                    <div class="modal-header">

                        <h5 class="modal-title">

                            <i
                                class="bi bi-link-45deg me-2"
                            ></i>

                            {{
                                isEditing
                                    ? "Editar Associação"
                                    : "Adicionar Disciplina"
                            }}

                        </h5>


                        <button
                            type="button"
                            class="btn-close"
                            data-bs-dismiss="modal"
                            aria-label="Fechar"
                        ></button>

                    </div>


                    <!-- BODY -->

                    <div class="modal-body">


                        <!-- ERRO FORM -->

                        <div
                            v-if="formError"
                            class="alert alert-danger"
                        >

                            <i
                                class="bi bi-exclamation-triangle me-2"
                            ></i>

                            {{ formError }}

                        </div>


                        <!-- CURSO -->

                        <div class="mb-3">

                            <label class="form-label fw-semibold">
                                Curso
                            </label>

                            <input
                                type="text"
                                class="form-control"
                                :value="selectedCourseName"
                                disabled
                            />

                        </div>


                        <!-- DISCIPLINA -->

                        <div class="mb-3">

                            <label class="form-label fw-semibold">
                                Disciplina
                            </label>

                            <select
                                v-model="form.subject_id"
                                class="form-select"
                                :disabled="isEditing"
                            >

                                <option value="">
                                    Selecionar disciplina
                                </option>

                                <option
                                    v-for="subject in availableSubjects"
                                    :key="subject.id"
                                    :value="subject.id"
                                >
                                    {{ subject.name }}
                                </option>

                            </select>


                            <small
                                v-if="!isEditing"
                                class="text-muted"
                            >
                                Apenas disciplinas ainda não associadas
                                aparecem nesta lista.
                            </small>

                        </div>


                        <!-- OBRIGATÓRIA -->

                        <div class="form-check">

                            <input
                                id="requiredSubject"
                                v-model="form.required"
                                class="form-check-input"
                                type="checkbox"
                            />

                            <label
                                for="requiredSubject"
                                class="form-check-label"
                            >
                                Disciplina obrigatória
                            </label>

                        </div>

                    </div>


                    <!-- FOOTER -->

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
                            class="btn btn-primary"
                            :disabled="saving"
                            @click="saveAssociation"
                        >

                            <span
                                v-if="saving"
                                class="spinner-border spinner-border-sm me-2"
                            ></span>

                            <i
                                v-else
                                class="bi bi-check-lg me-1"
                            ></i>

                            {{
                                saving
                                    ? "Salvando..."
                                    : "Salvar"
                            }}

                        </button>

                    </div>

                </div>

            </div>

        </div>

    </div>
</template>


<script setup>

import {ref,computed,onMounted} from "vue";
import {Modal} from "bootstrap";
import api from "../services/api";


// =========================================================
// ESTADO
// =========================================================

const universities = ref([]);

const courses = ref([]);

const subjects = ref([]);

const courseSubjects = ref([]);

const selectedUniversity = ref("");

const selectedCourse = ref("");

const loadingUniversities = ref(false);

const loadingCourses = ref(false);

const loadingSubjects = ref(false);

const saving = ref(false);

const error = ref("");

const formError = ref("");

const isEditing = ref(false);

const editingId = ref(null);


// =========================================================
// MODAL
// =========================================================

const modalElement = ref(null);

let courseSubjectModal = null;


// =========================================================
// FORMULÁRIO
// =========================================================

const form = ref({
    subject_id: "",
    required: true
});


// =========================================================
// CURSO SELECIONADO
// =========================================================

const selectedCourseName = computed(() => {

    const course = courses.value.find(
        item =>
            Number(item.id) ===
            Number(selectedCourse.value)
    );

    return course?.name || "";

});


// =========================================================
// DISCIPLINAS DISPONÍVEIS
// =========================================================

const availableSubjects = computed(() => {

    const associatedIds =
        courseSubjects.value.map(
            item =>
                Number(
                    item.subject_id ||
                    item.subject?.id ||
                    item.id
                )
        );

    return subjects.value.filter(
        subject =>
            !associatedIds.includes(
                Number(subject.id)
            )
    );

});


// =========================================================
// RESET FORM
// =========================================================

const resetForm = () => {

    isEditing.value = false;

    editingId.value = null;

    form.value = {
        subject_id: "",
        required: true
    };

    formError.value = "";

};


// =========================================================
// CARREGAR UNIVERSIDADES
// =========================================================

const loadUniversities = async () => {

    loadingUniversities.value = true;

    error.value = "";

    try {

        const response =
            await api.get("/universities");

        universities.value =
            response.data.universities ||
            response.data.data ||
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


// =========================================================
// CARREGAR CURSOS DA UNIVERSIDADE
// =========================================================

const loadCourses = async () => {

    if (!selectedUniversity.value) {

        courses.value = [];

        selectedCourse.value = "";

        return;

    }

    loadingCourses.value = true;

    error.value = "";

    try {

        const response =
            await api.get(
                `/courses/university/${selectedUniversity.value}`
            );

        courses.value =
            response.data.courses ||
            response.data.data ||
            [];

    } catch (err) {

        console.error(
            "Erro ao carregar cursos:",
            err
        );

        error.value =
            err.response?.data?.message ||
            "Erro ao carregar cursos.";

        courses.value = [];

    } finally {

        loadingCourses.value = false;

    }

};


// =========================================================
// MUDANÇA DE UNIVERSIDADE
// =========================================================

const handleUniversityChange = async () => {

    selectedCourse.value = "";

    courseSubjects.value = [];

    await loadCourses();

};


// =========================================================
// CARREGAR DISCIPLINAS
// =========================================================

const loadSubjects = async () => {

    loadingSubjects.value = true;

    try {

        const response =
            await api.get("/subjects");

        subjects.value =
            response.data.subjects ||
            response.data.data ||
            [];

    } catch (err) {

        console.error(
            "Erro ao carregar disciplinas:",
            err
        );

        error.value =
            err.response?.data?.message ||
            "Erro ao carregar disciplinas.";

    } finally {

        loadingSubjects.value = false;

    }

};


// =========================================================
// CARREGAR ASSOCIAÇÕES DO CURSO
// =========================================================

const loadCourseSubjects = async () => {

    if (!selectedCourse.value) {

        courseSubjects.value = [];

        return;

    }

    loadingSubjects.value = true;

    error.value = "";

    try {

        const response =
            await api.get(
                `/subjects/course/${selectedCourse.value}`
            );


        const data =
            response.data.subjects ||
            response.data.data ||
            [];


        /*
         * O backend retorna as disciplinas através
         * da relação Course <-> Subject.
         *
         * Normalizamos o resultado para que o template
         * continue trabalhando com:
         *
         * item.subject
         * item.subject_id
         * item.required
         */

        courseSubjects.value =
            data.map(subject => {

                const courseRelation =
                    subject.courses?.find(
                        course =>
                            Number(course.id) ===
                            Number(selectedCourse.value)
                    );

                const through =
                    courseRelation?.CourseSubject ||
                    courseRelation?.courseSubjects ||
                    {};

                return {

                    id: subject.id,

                    subject_id: subject.id,

                    subject: subject,

                    required:
                        through.required ??
                        true

                };

            });

    } catch (err) {

        console.error(
            "Erro ao carregar disciplinas do curso:",
            err
        );

        error.value =
            err.response?.data?.message ||
            "Erro ao carregar disciplinas do curso.";

        courseSubjects.value = [];

    } finally {

        loadingSubjects.value = false;

    }

};


// =========================================================
// ABRIR MODAL - CRIAR
// =========================================================

const openCreateModal = () => {

    resetForm();

    if (!courseSubjectModal) {

        courseSubjectModal =
            new Modal(
                modalElement.value
            );

    }

    courseSubjectModal.show();

};


// =========================================================
// ABRIR MODAL - EDITAR
// =========================================================

const openEditModal = (item) => {

    isEditing.value = true;

    editingId.value = item.id;

    form.value = {

        subject_id:
            item.subject_id ||
            item.subject?.id ||
            "",

        required:
            item.required !== false

    };

    formError.value = "";

    if (!courseSubjectModal) {

        courseSubjectModal =
            new Modal(
                modalElement.value
            );

    }

    courseSubjectModal.show();

};


// =========================================================
// SALVAR ASSOCIAÇÃO
// =========================================================

const saveAssociation = async () => {

    formError.value = "";


    if (!selectedCourse.value) {

        formError.value =
            "Selecione um curso primeiro.";

        return;

    }


    if (!form.value.subject_id) {

        formError.value =
            "Selecione uma disciplina.";

        return;

    }


    saving.value = true;


    try {

        const payload = {

            course_id:
                Number(
                    selectedCourse.value
                ),

            subject_id:
                Number(
                    form.value.subject_id
                ),

            required:
                Boolean(
                    form.value.required
                )

        };


        // =================================================
        // CRIAR ASSOCIAÇÃO
        // =================================================

        if (!isEditing.value) {

            await api.post(
                "/subjects/course",
                payload
            );

        }


        // =================================================
        // EDITAR ASSOCIAÇÃO
        // =================================================


        else {
            await api.put(`/subjects/course/${selectedCourse.value}/${form.value.subject_id}`,
        {
            required: Boolean(form.value.required)
        }
    );

        }


        // =================================================
        // FECHAR MODAL
        // =================================================

        courseSubjectModal.hide();


        // =================================================
        // RECARREGAR TABELA
        // =================================================

        await loadCourseSubjects();


        // =================================================
        // RESET
        // =================================================

        resetForm();

    } catch (err) {

        console.error(
            "Erro ao salvar associação:",
            err
        );

        formError.value =
            err.response?.data?.message ||
            "Erro ao salvar associação.";

    } finally {

        saving.value = false;

    }

};


// =========================================================
// REMOVER ASSOCIAÇÃO
// =========================================================

const removeAssociation = async (item) => {

    const subjectName =
        item.subject?.name ||
        item.name ||
        "esta disciplina";


    const confirmed =
        window.confirm(
            `Tem certeza que deseja remover "${subjectName}" deste curso?`
        );


    if (!confirmed) {

        return;

    }


    error.value = "";


    try {

        const subjectId =
            item.subject_id ||
            item.subject?.id ||
            item.id;


        await api.delete(
            `/subjects/course/${selectedCourse.value}/${subjectId}`
        );


        await loadCourseSubjects();

    } catch (err) {

        console.error(
            "Erro ao remover associação:",
            err
        );

        error.value =
            err.response?.data?.message ||
            "Erro ao remover associação.";

    }

};


// =========================================================
// ON MOUNTED
// =========================================================

onMounted(async () => {

    await Promise.all([

        loadUniversities(),

        loadSubjects()

    ]);

});

</script>