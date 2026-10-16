<script setup>
import { ref, computed, onMounted } from "vue";
import { useRoute, useRouter } from "vue-router";
import api from "../../services/api.js";
import { useClientAuthStore } from "../../stores/clientAuthStore.js";

const route = useRoute();
const router = useRouter();
const authStore = useClientAuthStore();

const subject = ref(null);
const loading = ref(true);
const error = ref("");

// materiais de estudo e progresso da disciplina
const materials = ref([]);
const progress = ref(null);
const loadingMaterials = ref(false);

// visualizador de PDF (mesmo padrão do ClientExams)
const docPreview = ref(null);
const openingMaterial = ref(null);
const materialError = ref("");

const courseId = route.query.course;
const subjectId = route.params.id;

/*
|--------------------------------------------------------------------------
| DADOS DO CLIENTE
|--------------------------------------------------------------------------
*/
const client = computed(() => authStore.client);

/*
|--------------------------------------------------------------------------
| CARREGAR DISCIPLINA
|--------------------------------------------------------------------------
*/
const loadSubject = async () => {
    loading.value = true;
    error.value = "";

    try {
        const response = await api.get(`/subjects/${subjectId}`);

        if (response.data?.subject) {
            subject.value = response.data.subject;
        } else if (response.data?.data) {
            subject.value = response.data.data;
        } else {
            subject.value = response.data;
        }
    } catch (err) {
        console.error("Erro ao carregar disciplina:", err);

        error.value =
            err.response?.data?.message ||
            "Não foi possível carregar esta disciplina.";
    } finally {
        loading.value = false;
    }
};

/*
|--------------------------------------------------------------------------
| VOLTAR AO CURSO
|--------------------------------------------------------------------------
*/
const backToCourse = () => {
    if (courseId) {
        router.push({
            name: "ClientCourseDetails",
            params: {
                id: courseId
            }
        });
    } else {
        router.push({
            name: "ClientDashboard"
        });
    }
};

/*
|--------------------------------------------------------------------------
| INICIAR EXAME
|--------------------------------------------------------------------------
*/
const startExam = () => {
    /*
     * A rota de exames será ligada quando o módulo
     * de exames estiver implementado.
     */
    router.push({
        name: "ClientExams",
        query: {
            subject: subjectId,
            course: courseId
        }
    });
};

/*
|--------------------------------------------------------------------------
| MATERIAIS DE ESTUDO
|--------------------------------------------------------------------------
*/
const loadMaterials = async () => {
    loadingMaterials.value = true;
    materialError.value = "";

    try {
        const response = await api.get(
            `/study-material/subject/${subjectId}/list`
        );

        materials.value = response.data.materials || [];
    } catch (err) {
        console.error("Erro ao carregar materiais:", err);
        materials.value = [];
        materialError.value =
            err.response?.data?.message ||
            "Não foi possível carregar os materiais.";
    } finally {
        loadingMaterials.value = false;
    }
};

/*
|--------------------------------------------------------------------------
| PROGRESSO DA DISCIPLINA
|--------------------------------------------------------------------------
*/
const loadProgress = async () => {
    try {
        const response = await api.get(
            `/study-material/subject/${subjectId}/progress`
        );

        progress.value = response.data.progress || null;
    } catch (err) {
        console.error("Erro ao carregar progresso:", err);
        progress.value = null;
    }
};

/*
|--------------------------------------------------------------------------
| ABRIR MATERIAL
|--------------------------------------------------------------------------
|
| PDF: descarrega como blob (rota exige token) e abre
| no visualizador embutido. Link: abre em nova aba e
| marca como aberto.
|
*/
const openMaterial = async (material) => {
    if (openingMaterial.value) {
        return;
    }

    materialError.value = "";
    openingMaterial.value = material.id;

    // marca como aberto (progresso) — não bloqueia a abertura
    const markOpened = api.post(
        `/study-material/${material.id}/open`
    ).catch(() => null);

    try {
        if (material.type === "link") {
            if (material.external_url) {
                window.open(material.external_url, "_blank");
            }

            await markOpened;
            await loadProgress();
            // actualiza o flag localmente
            const m = materials.value.find(
                (x) => x.id === material.id
            );
            if (m) {
                m.opened = true;
            }
            return;
        }
        // PDF — rota exige Authorization, por isso
        // não usamos <a href>.
        const response = await api.get(
            `/study-material/${material.id}/file`,
            {
                responseType: "blob",
                headers: {
                    Authorization:
                        `Bearer ${
                            localStorage.getItem("client_token")
                        }`
                }
            }
        );

        const blob = new Blob(
            [response.data],
            { type: "application/pdf" }
        );
        docPreview.value = {
            url: URL.createObjectURL(blob),
            title: material.title
        };

        await markOpened;
        await loadProgress();

        const m = materials.value.find(
            (x) => x.id === material.id
        );
        if (m) {
            m.opened = true;
        }
    } catch (err) {
        console.error("Erro ao abrir material:", err);
        materialError.value =
            err.response?.data?.message ||
            "Não foi possível abrir o material.";
    } finally {
        openingMaterial.value = null;
    }
};

const closeDocPreview = () => {
    if (docPreview.value) {
        URL.revokeObjectURL(docPreview.value.url);
        docPreview.value = null;
    }
};

/*
|--------------------------------------------------------------------------
| AGRUPAR MATERIAIS POR TÓPICO
|--------------------------------------------------------------------------
*/
const groupedMaterials = computed(() => {
    const groups = new Map();

    for (const m of materials.value) {
        const key = m.topic?.name || "Geral";

        if (!groups.has(key)) {
            groups.set(key, []);
        }

        groups.get(key).push(m);
    }

    return Array.from(groups.entries()).map(
        ([topic, items]) => ({ topic, items })
    );
});

onMounted(() => {
    loadSubject();
    loadMaterials();
    loadProgress();
});
</script>

<template>

    <div class="subject-page">

        <!-- =========================================================
             NAVBAR
        ========================================================== -->

        <nav class="navbar bg-white border-bottom shadow-sm">

            <div class="container-fluid px-4">

                <div class="d-flex align-items-center">

                    <button
                        class="btn btn-light back-button me-3"
                        @click="backToCourse"
                    >
                        <i class="bi bi-arrow-left"></i>
                    </button>

                    <router-link
                        to="/client/dashboard"
                        class="navbar-brand fw-bold text-primary mb-0"
                    >
                        <i class="bi bi-mortarboard-fill me-2"></i>
                        Admissão Mz
                    </router-link>

                </div>

                <div class="d-flex align-items-center">

                    <div class="student-avatar">

                        {{
                            client?.name
                                ?.charAt(0)
                                ?.toUpperCase() || "C"
                        }}

                    </div>

                    <span class="student-name d-none d-md-inline ms-2">
                        {{ client?.name || "Estudante" }}
                    </span>

                </div>

            </div>

        </nav>


        <!-- =========================================================
             LOADING
        ========================================================== -->

        <div
            v-if="loading"
            class="container-fluid px-4 py-5"
        >

            <div class="loading-page">

                <div class="loading-icon"></div>

                <div class="loading-title"></div>

                <div class="loading-line"></div>

                <div class="loading-line short"></div>

            </div>

        </div>


        <!-- =========================================================
             ERRO
        ========================================================== -->

        <div
            v-else-if="error"
            class="container py-5"
        >

            <div class="error-card">

                <div class="error-icon">
                    <i class="bi bi-exclamation-triangle-fill"></i>
                </div>

                <h3>
                    Não foi possível carregar a disciplina
                </h3>

                <p>
                    {{ error }}
                </p>

                <div class="d-flex justify-content-center gap-2">

                    <button
                        class="btn btn-primary"
                        @click="loadSubject"
                    >
                        <i class="bi bi-arrow-clockwise me-1"></i>
                        Tentar novamente
                    </button>

                    <button
                        class="btn btn-outline-secondary"
                        @click="backToCourse"
                    >
                        Voltar
                    </button>

                </div>

            </div>

        </div>


        <!-- =========================================================
             CONTEÚDO
        ========================================================== -->

        <main
            v-else-if="subject"
            class="container-fluid px-4 py-4"
        >

            <!-- =====================================================
                 BREADCRUMB
            ====================================================== -->

            <div class="breadcrumb-area mb-4">

                <button
                    class="breadcrumb-link"
                    @click="backToCourse"
                >
                    Curso
                </button>

                <i class="bi bi-chevron-right"></i>

                <span>
                    {{ subject.name }}
                </span>

            </div>


            <!-- =====================================================
                 HERO
            ====================================================== -->

            <section class="subject-hero mb-5">

                <div class="subject-hero-content">

                    <div class="subject-main-icon">
                        <i class="bi bi-book-half"></i>
                    </div>

                    <div>

                        <div class="subject-kicker">
                            DISCIPLINA
                        </div>

                        <h1>
                            {{ subject.name }}
                        </h1>

                        <p>
                            {{
                                subject.description ||
                                "Prepare-se e desenvolva os seus conhecimentos nesta disciplina."
                            }}
                        </p>

                        <div class="hero-tags">

                            <span>
                                <i class="bi bi-check-circle-fill me-1"></i>
                                Disponível
                            </span>

                            <span>
                                <i class="bi bi-journal-bookmark me-1"></i>
                                Área de estudo
                            </span>

                        </div>

                    </div>

                </div>

                <div class="hero-decoration">

                    <i class="bi bi-book floating-book"></i>

                    <i class="bi bi-lightbulb floating-bulb"></i>

                    <div class="decoration-circle one"></div>

                    <div class="decoration-circle two"></div>

                </div>

            </section>


            <!-- =====================================================
                 PROGRESSO
            ====================================================== -->

            <section class="row g-4 mb-5">

                <div class="col-lg-8">

                    <div class="progress-card">

                        <div class="progress-header">

                            <div>

                                <span>
                                    SEU PROGRESSO
                                </span>

                                <h3>
                                    Comece a sua preparação
                                </h3>

                            </div>

                            <div class="progress-percentage">
                                {{ progress?.percent ?? 0 }}%
                            </div>

                        </div>

                        <div class="progress mt-3">

                            <div
                                class="progress-bar"
                                :style="{
                                    width: (progress?.percent ?? 0) + '%'
                                }"
                            ></div>

                        </div>

                        <div class="progress-info">

                            <span>
                                {{
                                    progress?.total
                                        ? `${progress.opened} de ${progress.total} materiais abertos`
                                        : "Nenhum conteúdo concluído"
                                }}
                            </span>

                            <span>
                                {{ progress?.percent ?? 0 }} de 100%
                            </span>

                        </div>

                    </div>

                </div>


                <div class="col-lg-4">

                    <div class="exam-card">

                        <div class="exam-icon">
                            <i class="bi bi-pencil-square"></i>
                        </div>

                        <div>

                            <small>
                                PREPARAÇÃO
                            </small>

                            <h4>
                                Exames
                            </h4>

                            <p>
                                Teste os seus conhecimentos.
                            </p>

                        </div>

                        <button
                            class="exam-button"
                            @click="startExam"
                        >
                            <i class="bi bi-arrow-right"></i>
                        </button>

                    </div>

                </div>

            </section>


            <!-- =====================================================
                 MATERIAIS DE ESTUDO
            ====================================================== -->

            <section>

                <div class="section-header mb-4">

                    <div>

                        <span>
                            APRENDA PASSO A PASSO
                        </span>

                        <h2>
                            Sua área de estudo
                        </h2>

                        <p>
                            Tudo o que precisa para preparar-se.
                        </p>

                    </div>

                </div>


                <!-- LOADING -->
                <div v-if="loadingMaterials" class="loading-page">
                    <div class="loading-line"></div>
                    <div class="loading-line short"></div>
                </div>

                <!-- ERRO -->
                <div
                    v-else-if="materialError"
                    class="alert alert-danger"
                >
                    {{ materialError }}
                    <button
                        type="button"
                        class="btn-close"
                        @click="materialError = ''"
                    ></button>
                </div>

                <!-- SEM MATERIAIS -->
                <div
                    v-else-if="materials.length === 0"
                    class="empty-state"
                >
                    <p>
                        Ainda não existem materiais de estudo
                        disponíveis para esta disciplina.
                    </p>
                </div>

                <!-- MATERIAIS -->
                <div v-else>

                    <div
                        v-for="group in groupedMaterials"
                        :key="group.topic"
                        class="mb-5"
                    >

                        <h4 class="topic-group-title">
                            <i class="bi bi-diagram-3 me-2"></i>
                            {{ group.topic }}
                        </h4>

                        <div class="row g-4">

                            <div
                                v-for="material in group.items"
                                :key="material.id"
                                class="col-xl-4 col-lg-6"
                            >

                                <article class="topic-card">

                                    <div class="topic-top">

                                        <div class="topic-icon">
                                            <i
                                                class="bi"
                                                :class="
                                                    material.type === 'pdf'
                                                        ? 'bi-file-earmark-pdf'
                                                        : 'bi-box-arrow-up-right'
                                                "
                                            ></i>
                                        </div>

                                        <span
                                            :class="[
                                                'topic-status',
                                                material.opened
                                                    ? 'available'
                                                    : 'coming'
                                            ]"
                                        >
                                            {{
                                                material.opened
                                                    ? 'Aberto'
                                                    : 'Por abrir'
                                            }}
                                        </span>

                                    </div>

                                    <h3>
                                        {{ material.title }}
                                    </h3>

                                    <p>
                                        {{
                                            material.description ||
                                            (material.type === 'pdf'
                                                ? 'Documento PDF para estudo.'
                                                : 'Link externo de apoio.')
                                        }}
                                    </p>

                                    <div class="topic-footer">

                                        <button
                                            class="btn btn-outline-primary w-100"
                                            :disabled="openingMaterial === material.id"
                                            @click="openMaterial(material)"
                                        >
                                            <span
                                                v-if="openingMaterial === material.id"
                                                class="spinner-border spinner-border-sm me-2"
                                            ></span>
                                            <i
                                                v-else
                                                class="bi"
                                                :class="
                                                    material.type === 'pdf'
                                                        ? 'bi-eye me-2'
                                                        : 'bi-box-arrow-up-right me-2'
                                                "
                                            ></i>
                                            {{
                                                material.type === 'pdf'
                                                    ? 'Abrir material'
                                                    : 'Abrir link'
                                            }}
                                        </button>

                                    </div>

                                </article>

                            </div>

                        </div>

                    </div>

                </div>

            </section>


            <!-- =====================================================
                 DICAS
            ====================================================== -->

            <section class="tips-card mt-5">

                <div class="tips-icon">

                    <i class="bi bi-lightbulb-fill"></i>

                </div>

                <div>

                    <span>
                        DICA DE ESTUDO
                    </span>

                    <h3>
                        Estude um pouco todos os dias
                    </h3>

                    <p>
                        Uma preparação consistente ajuda a consolidar
                        melhor os conhecimentos. Explore os conteúdos,
                        pratique e depois teste o seu conhecimento nos
                        exames.
                    </p>

                </div>

            </section>


        </main>


        <!-- =========================================================
             VISUALIZADOR DE PDF
        ========================================================== -->
        <div
            v-if="docPreview"
            class="doc-overlay"
            @click.self="closeDocPreview"
        >
            <div class="doc-viewer">

                <div class="doc-viewer-header">
                    <span class="doc-viewer-title">
                        <i class="bi bi-file-earmark-pdf me-2"></i>
                        {{ docPreview.title }}
                    </span>

                    <button
                        type="button"
                        class="doc-viewer-close"
                        @click="closeDocPreview"
                    >
                        <i class="bi bi-x-lg me-1"></i>
                        Fechar
                    </button>
                </div>

                <iframe
                    :src="docPreview.url"
                    class="doc-frame"
                    title="Material de estudo"
                ></iframe>

            </div>
        </div>


        <!-- =========================================================
             FOOTER
        ========================================================== -->

        <footer class="footer">

            <div class="container-fluid px-4">

                <div class="d-flex justify-content-between flex-wrap gap-2">

                    <span>
                        © {{ new Date().getFullYear() }} Admissão Mz
                    </span>

                    <span>
                        Preparação para exames
                    </span>

                </div>

            </div>

        </footer>

    </div>

</template>


<style scoped>

/* ================================================================
   BASE
================================================================ */

.subject-page {
    min-height: 100vh;
    background: #f6f8fc;
    color: #1f2937;
}


/* ================================================================
   NAVBAR
================================================================ */

.navbar {
    min-height: 70px;
}

.back-button {
    width: 42px;
    height: 42px;
    border-radius: 12px;
}

.student-avatar {
    width: 40px;
    height: 40px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    background: #0d6efd;
    color: white;
    font-weight: 800;
}

.student-name {
    font-size: 0.85rem;
    font-weight: 600;
}


/* ================================================================
   BREADCRUMB
================================================================ */

.breadcrumb-area {
    display: flex;
    align-items: center;
    gap: 10px;
    color: #6b7280;
    font-size: 0.88rem;
}

.breadcrumb-link {
    border: 0;
    background: transparent;
    color: #0d6efd;
    font-weight: 700;
    padding: 0;
}


/* ================================================================
   HERO
================================================================ */

.subject-hero {
    position: relative;
    overflow: hidden;
    min-height: 270px;
    padding: 45px;
    border-radius: 26px;
    color: white;
    background:
        linear-gradient(
            135deg,
            #0d6efd,
            #2144a8 60%,
            #172554
        );
    box-shadow: 0 20px 50px rgba(13,110,253,0.20);
}

.subject-hero-content {
    position: relative;
    z-index: 3;
    display: flex;
    align-items: center;
    gap: 30px;
    max-width: 850px;
}

.subject-main-icon {
    min-width: 110px;
    width: 110px;
    height: 110px;
    border-radius: 30px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(255,255,255,0.13);
    border: 1px solid rgba(255,255,255,0.22);
    font-size: 50px;
}

.subject-kicker {
    font-size: 0.72rem;
    letter-spacing: 2px;
    font-weight: 800;
    opacity: 0.75;
    margin-bottom: 8px;
}

.subject-hero h1 {
    font-size: clamp(2rem, 4vw, 3rem);
    font-weight: 800;
    margin-bottom: 12px;
}

.subject-hero p {
    max-width: 700px;
    opacity: 0.85;
    line-height: 1.7;
    margin-bottom: 18px;
}

.hero-tags {
    display: flex;
    gap: 10px;
    flex-wrap: wrap;
}

.hero-tags span {
    padding: 7px 12px;
    border-radius: 30px;
    background: rgba(255,255,255,0.12);
    font-size: 0.78rem;
}

.hero-decoration {
    position: absolute;
    inset: 0;
    pointer-events: none;
}

.floating-book,
.floating-bulb {
    position: absolute;
    opacity: 0.10;
    font-size: 65px;
}

.floating-book {
    right: 15%;
    top: 20%;
}

.floating-bulb {
    right: 7%;
    bottom: 18%;
}

.decoration-circle {
    position: absolute;
    border-radius: 50%;
    border: 35px solid rgba(255,255,255,0.04);
}

.decoration-circle.one {
    width: 350px;
    height: 350px;
    right: -130px;
    top: -180px;
}

.decoration-circle.two {
    width: 250px;
    height: 250px;
    right: 100px;
    bottom: -180px;
}


/* ================================================================
   PROGRESS
================================================================ */

.progress-card {
    background: white;
    border-radius: 20px;
    padding: 27px;
    border: 1px solid #edf0f5;
    box-shadow: 0 8px 25px rgba(20,30,50,0.04);
}

.progress-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
}

.progress-header span {
    font-size: 0.7rem;
    font-weight: 800;
    color: #0d6efd;
    letter-spacing: 1.3px;
}

.progress-header h3 {
    font-size: 1.15rem;
    font-weight: 800;
    margin: 6px 0 0;
}

.progress-percentage {
    font-size: 2rem;
    font-weight: 800;
    color: #0d6efd;
}

.progress {
    height: 9px;
    border-radius: 20px;
    background: #edf1f7;
}

.progress-bar {
    border-radius: 20px;
}

.progress-info {
    display: flex;
    justify-content: space-between;
    margin-top: 10px;
    color: #8a93a1;
    font-size: 0.75rem;
}


/* ================================================================
   EXAM CARD
================================================================ */

.exam-card {
    height: 100%;
    display: flex;
    align-items: center;
    gap: 15px;
    background: #fff;
    border-radius: 20px;
    padding: 22px;
    border: 1px solid #edf0f5;
    box-shadow: 0 8px 25px rgba(20,30,50,0.04);
}

.exam-icon {
    width: 55px;
    min-width: 55px;
    height: 55px;
    border-radius: 15px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: #fff4d9;
    color: #c17c00;
    font-size: 24px;
}

.exam-card small {
    font-size: 0.65rem;
    color: #9a7b42;
    font-weight: 800;
}

.exam-card h4 {
    margin: 2px 0;
    font-size: 1rem;
    font-weight: 800;
}

.exam-card p {
    margin: 0;
    color: #8a93a1;
    font-size: 0.75rem;
}

.exam-button {
    margin-left: auto;
    width: 40px;
    height: 40px;
    min-width: 40px;
    border: 0;
    border-radius: 50%;
    background: #edf4ff;
    color: #0d6efd;
}


/* ================================================================
   SECTION
================================================================ */

.section-header span {
    color: #0d6efd;
    font-size: 0.7rem;
    font-weight: 800;
    letter-spacing: 1.5px;
}

.section-header h2 {
    margin: 5px 0;
    font-size: 1.8rem;
    font-weight: 800;
}

.section-header p {
    color: #6b7280;
    margin: 0;
}


/* ================================================================
   TOPICS
================================================================ */

.topic-card {
    height: 100%;
    background: white;
    border: 1px solid #edf0f5;
    border-radius: 20px;
    padding: 25px;
    box-shadow: 0 8px 25px rgba(20,30,50,0.04);
    transition: 0.25s ease;
    display: flex;
    flex-direction: column;
}

.topic-card:hover {
    transform: translateY(-5px);
    box-shadow: 0 18px 35px rgba(20,30,50,0.09);
}

.topic-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
}

.topic-icon {
    width: 58px;
    height: 58px;
    border-radius: 17px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: #e8f1ff;
    color: #0d6efd;
    font-size: 25px;
}

.topic-status {
    font-size: 0.68rem;
    font-weight: 800;
    padding: 6px 10px;
    border-radius: 20px;
}

.topic-status.available {
    background: #e8f7ef;
    color: #198754;
}

.topic-status.coming {
    background: #f1f3f6;
    color: #7a8492;
}

.topic-card h3 {
    margin: 22px 0 10px;
    font-size: 1.12rem;
    font-weight: 800;
}

.topic-card p {
    color: #6b7280;
    line-height: 1.65;
    font-size: 0.86rem;
    flex: 1;
}

.topic-footer {
    margin-top: 20px;
}


/* ================================================================
   TIPS
================================================================ */

.tips-card {
    display: flex;
    align-items: center;
    gap: 20px;
    padding: 28px;
    border-radius: 22px;
    background: white;
    border: 1px solid #edf0f5;
    box-shadow: 0 8px 25px rgba(20,30,50,0.04);
}

.tips-icon {
    min-width: 62px;
    width: 62px;
    height: 62px;
    border-radius: 17px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: #fff4d9;
    color: #c17c00;
    font-size: 27px;
}

.tips-card span {
    color: #c17c00;
    font-size: 0.68rem;
    font-weight: 800;
    letter-spacing: 1.4px;
}

.tips-card h3 {
    margin: 5px 0;
    font-size: 1.1rem;
    font-weight: 800;
}

.tips-card p {
    margin: 0;
    color: #6b7280;
    line-height: 1.6;
    font-size: 0.85rem;
}


/* ================================================================
   LOADING
================================================================ */

.loading-page {
    background: white;
    border-radius: 22px;
    padding: 50px;
    min-height: 300px;
}

.loading-icon {
    width: 90px;
    height: 90px;
    border-radius: 25px;
    background: #edf1f6;
    animation: pulse 1.3s infinite;
}

.loading-title {
    width: 50%;
    height: 35px;
    border-radius: 8px;
    background: #edf1f6;
    margin: 25px 0 15px;
    animation: pulse 1.3s infinite;
}

.loading-line {
    width: 75%;
    height: 15px;
    border-radius: 6px;
    background: #edf1f6;
    margin-bottom: 10px;
    animation: pulse 1.3s infinite;
}

.loading-line.short {
    width: 50%;
}

@keyframes pulse {
    0%, 100% {
        opacity: .5;
    }

    50% {
        opacity: 1;
    }
}


/* ================================================================
   ERROR
================================================================ */

.error-card {
    background: white;
    text-align: center;
    border-radius: 22px;
    padding: 65px 20px;
    border: 1px solid #edf0f5;
}

.error-icon {
    width: 75px;
    height: 75px;
    margin: 0 auto 20px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    background: #fff0f0;
    color: #dc3545;
    font-size: 30px;
}

.error-card h3 {
    font-weight: 800;
}

.error-card p {
    color: #6b7280;
}


/* ================================================================
   FOOTER
================================================================ */

.footer {
    margin-top: 60px;
    padding: 25px 0;
    background: white;
    border-top: 1px solid #edf0f5;
    color: #6b7280;
    font-size: 0.82rem;
}


/* ================================================================
   MOBILE
================================================================ */

@media (max-width: 768px) {

    .subject-hero {
        padding: 30px 22px;
    }

    .subject-hero-content {
        flex-direction: column;
        align-items: flex-start;
    }

    .subject-main-icon {
        width: 80px;
        min-width: 80px;
        height: 80px;
        border-radius: 20px;
        font-size: 35px;
    }

    .subject-hero h1 {
        font-size: 1.8rem;
    }

    .tips-card {
        align-items: flex-start;
    }

}


/* ================================================================
   NOVOS: MATERIAIS / VISUALIZADOR
================================================================ */

.topic-group-title {
    font-weight: 800;
    font-size: 1.15rem;
    margin-bottom: 18px;
    color: #1f2937;
}

.empty-state {
    background: white;
    border: 1px dashed #d7dfea;
    border-radius: 18px;
    padding: 45px 25px;
    text-align: center;
    color: #6b7280;
}

/* Visualizador de PDF */
.doc-overlay {
    position: fixed;
    inset: 0;
    background: rgba(15, 23, 42, 0.78);
    z-index: 1080;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 20px;
}

.doc-viewer {
    width: min(1000px, 100%);
    height: min(92vh, 1100px);
    background: #fff;
    border-radius: 14px;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.35);
}

.doc-viewer-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 12px 16px;
    background: #172033;
    color: #fff;
}

.doc-viewer-title {
    font-weight: 600;
    font-size: 14px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.doc-viewer-close {
    border: 0;
    background: rgba(255, 255, 255, 0.14);
    color: #fff;
    border-radius: 8px;
    padding: 7px 14px;
    font-size: 13px;
    cursor: pointer;
    flex-shrink: 0;
}

.doc-viewer-close:hover {
    background: rgba(255, 255, 255, 0.26);
}

.doc-frame {
    border: 0;
    width: 100%;
    flex: 1;
    background: #525659;
}
</style>

