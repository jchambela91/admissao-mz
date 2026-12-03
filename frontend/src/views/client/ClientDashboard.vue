<script setup>
import { computed, onMounted, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import api from "../../services/api.js";
import { useClientAuthStore } from "../../stores/clientAuthStore.js";
import { resolveUploadUrl } from "../../services/media.js";
import ClientHeader from "../../components/client/ClientHeader.vue";
import ClientSidebar from "../../components/client/ClientSidebar.vue";

const route = useRoute();
const router = useRouter();
const authStore = useClientAuthStore();

const loading = ref(true);
const error = ref("");
const universities = ref([]);
const faculties = ref([]);
const subjects = ref([]);
const stats = ref({ universities: 0, faculties: 0, courses: 0, subjects: 0, exams: 0 });
const search = ref("");
const activeTab = ref("universities");
const activeNav = ref("home");
const failedLogos = ref([]);
const solvedPanel = ref(null);

const firstName = computed(() => {
    const name = (authStore.client?.name || "Estudante").trim();
    return name.split(/\s+/)[0] || "Estudante";
});

const today = computed(() => new Date().toLocaleDateString("pt-MZ", {
    weekday: "long", day: "numeric", month: "long"
}));


/*
 * Logotipos oficiais por universidade.
 * Os ficheiros vivem em public/logos-universidades e servem de
 * alternativa quando a base de dados não tem (ou tem um caminho
 * inválido para) o logotipo da instituição.
 */
const UNIVERSITY_LOGOS = [
    { pattern: /\buem\b|eduardo\s*m?ondlane/i, logo: "/logos-universidades/uem.png" },
    { pattern: /\bup\b|pedag[oó]gica/i, logo: "/logos-universidades/up.png" },
    { pattern: /unilicungo|licungo/i, logo: "/logos-universidades/unilicungo.png" },
    { pattern: /unil[uú]rio|l[uú]rio/i, logo: "/logos-universidades/unilurio.jpg" },
    { pattern: /unip[uú]ngu[eè]|p[uú]ngu[eè]/i, logo: "/logos-universidades/unipungue.jpg" },
    { pattern: /unizambeze|zambeze/i, logo: "/logos-universidades/unizambeze.jpg" },
    { pattern: /unirovuma|rovuma/i, logo: "/logos-universidades/unirovuma.png" },
    { pattern: /\bujc\b|joaquim\s*chissano/i, logo: "/logos-universidades/ujc.png" },
    { pattern: /\biscam\b/i, logo: "/logos-universidades/iscam.jpg" },
    { pattern: /\biscisa\b|ci[eê]ncias\s+de\s+sa[uú]de/i, logo: "/logos-universidades/iscisa.jpg" },
    { pattern: /\bacipol\b/i, logo: "/logos-universidades/acipol.jpg" },
    { pattern: /academia\s*militar/i, logo: "/logos-universidades/academia-militar.jpg" },
    { pattern: /n[aá]utica/i, logo: "/logos-universidades/escola-nautica.png" },
    { pattern: /\bcfjj\b|jur[ií]dica/i, logo: "/logos-universidades/cfjj.png" }
];

const universityLogo = (university) => {
    const entry = UNIVERSITY_LOGOS.find((item) =>
        item.pattern.test(
            `${university?.short_name || ""} ${university?.name || ""}`
        )
    );

    return entry?.logo || resolveUploadUrl(university?.logo);
};

const universityFaculties = (universityId) =>
    faculties.value.filter((faculty) => Number(faculty.university_id) === Number(universityId));

const universityCourses = (universityId) =>
    universityFaculties(universityId).reduce((sum, faculty) => sum + (faculty.courses?.length || 0), 0);

const filteredUniversities = computed(() => {
    const term = search.value.trim().toLowerCase();
    if (!term) return universities.value;

    return universities.value.filter((university) =>
        `${university.name} ${university.short_name || ""} ${university.description || ""}`.toLowerCase().includes(term)
    );
});

const filteredFaculties = computed(() => {
    const term = search.value.trim().toLowerCase();
    if (!term) return faculties.value;

    return faculties.value.filter((faculty) =>
        `${faculty.name} ${faculty.university?.name || ""} ${faculty.location || ""}`.toLowerCase().includes(term)
    );
});

const filteredSubjects = computed(() => {
    const term = search.value.trim().toLowerCase();
    if (!term) return subjects.value;
    return subjects.value.filter((subject) => subject.name.toLowerCase().includes(term));
});

const goUniversity = (university) => router.push({ name: "ClientUniversityDetails", params: { id: university.id } });
const goFaculty = (faculty) => router.push({ name: "ClientFacultyDetails", params: { id: faculty.id } });
const goSubject = (subject) => router.push({ name: "ClientSubjectDetails", params: { id: subject.id } });
const goExams = () => router.push({ name: "ClientExams" });
const goSolved = () => router.push({ name: "ClientSolvedExams" });

const solvedPrice = computed(() => {
    const value = Number(solvedPanel.value?.amount || 170);
    return `${value.toLocaleString("pt-MZ", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} MT`;
});

// Painel de exames resolvidos: mostra o preço actual e se o
// aluno já tem o acesso desbloqueado.
const loadSolvedPanel = async () => {
    try {
        const response = await api.get("/panels/me");
        solvedPanel.value = (response.data.panels || [])
            .find((panel) => panel.key === "solved_exams") || null;
    } catch {
        solvedPanel.value = null;
    }
};

const load = async () => {
    loading.value = true;
    error.value = "";

    try {
        const [universitiesResponse, facultiesResponse, subjectsResponse, statsResponse] = await Promise.all([
            api.get("/universities"),
            api.get("/faculties"),
            api.get("/subjects"),
            api.get("/public/stats")
        ]);

        universities.value = universitiesResponse.data.universities || [];
        faculties.value = facultiesResponse.data.faculties || [];
        subjects.value = subjectsResponse.data.subjects || [];
        stats.value = statsResponse.data;
    } catch (err) {
        error.value = err.response?.data?.message || "Não foi possível carregar a sua área de estudo.";
    } finally {
        loading.value = false;
    }
};

const openMaterials = () => {
    activeTab.value = "materials";
    activeNav.value = "materials";
    window.setTimeout(() => {
        document.getElementById("materials-section")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 60);
};

const handleSidebar = (item) => {
    activeNav.value = item.key;

    if (item.key === "materials") {
        openMaterials();
        return;
    }

    window.scrollTo({ top: 0, behavior: "smooth" });
};

onMounted(() => {
    load();
    loadSolvedPanel();

    if (String(route.query.section || "") === "materials") {
        window.setTimeout(openMaterials, 400);
    }
});
</script>

<template>
    <div class="client-dashboard">
        <ClientHeader />

        <div class="dashboard-layout">
            <ClientSidebar :active="activeNav" @select="handleSidebar" />

            <main class="explore-content">
                <section class="explore-hero">
                    <div class="hero-copy">
                        <span class="hero-eyebrow">EXPLORAR UNIVERSIDADES</span>
                        <h1>Olá, {{ firstName }}. Onde quer estudar?</h1>
                        <p>
                            Conheça as universidades, percorra as faculdades e descubra os cursos
                            e disciplinas que fazem parte do seu futuro.
                        </p>

                        <div class="hero-actions">
                            <button type="button" class="btn-hero primary" @click="goExams">
                                <i class="bi bi-journal-check"></i>
                                Praticar exames
                            </button>
                            <button type="button" class="btn-hero ghost" @click="openMaterials">
                                <i class="bi bi-folder2-open"></i>
                                Materiais de apoio
                            </button>
                        </div>
                    </div>

                    <div class="hero-date">
                        <i class="bi bi-calendar3"></i>
                        <span>{{ today }}</span>
                        <small>{{ stats.exams }} exames publicados</small>
                    </div>
                </section>

                <section class="stats-grid">
                    <article class="stat-tile">
                        <span class="stat-icon blue"><i class="bi bi-buildings"></i></span>
                        <div><strong>{{ stats.universities }}</strong><small>Universidades</small></div>
                    </article>
                    <article class="stat-tile">
                        <span class="stat-icon teal"><i class="bi bi-bank"></i></span>
                        <div><strong>{{ stats.faculties }}</strong><small>Faculdades</small></div>
                    </article>
                    <article class="stat-tile">
                        <span class="stat-icon green"><i class="bi bi-mortarboard"></i></span>
                        <div><strong>{{ stats.courses }}</strong><small>Cursos</small></div>
                    </article>
                    <article class="stat-tile">
                        <span class="stat-icon amber"><i class="bi bi-book"></i></span>
                        <div><strong>{{ stats.subjects }}</strong><small>Disciplinas</small></div>
                    </article>
                </section>

                <section class="solved-banner" :class="{ unlocked: solvedPanel?.has_access }">
                    <span class="solved-banner-icon">
                        <i class="bi" :class="solvedPanel?.has_access ? 'bi-unlock-fill' : 'bi-file-earmark-check-fill'"></i>
                    </span>

                    <div class="solved-banner-copy">
                        <span class="solved-banner-label">EXAMES RESOLVIDOS</span>
                        <h2>Estude com a correcção completa</h2>
                        <p v-if="solvedPanel?.has_access">
                            O seu acesso está activo. Descarregue os cadernos de exames com as respostas.
                        </p>
                        <p v-else>
                            Exames de admissão com gabarito, por uma taxa única de
                            <strong>{{ solvedPrice }}</strong>. Pague com M-Pesa ou e-Mola.
                        </p>
                    </div>

                    <button type="button" class="solved-banner-action" @click="goSolved">
                        {{ solvedPanel?.has_access ? "Descarregar exames" : "Desbloquear painel" }}
                        <i class="bi bi-arrow-right"></i>
                    </button>
                </section>

                <div v-if="error" class="alert alert-danger">
                    {{ error }}
                    <button type="button" class="btn btn-sm btn-danger ms-3" @click="load">Tentar novamente</button>
                </div>

                <div v-if="loading" class="loading-state">
                    <span class="spinner-border text-primary"></span>
                    <p>A carregar universidades e faculdades...</p>
                </div>

                <template v-else>
                    <section class="explore-toolbar">
                        <nav class="explore-tabs">
                            <button type="button" :class="{ active: activeTab === 'universities' }" @click="activeTab = 'universities'">
                                <i class="bi bi-buildings"></i> Universidades
                                <span>{{ universities.length }}</span>
                            </button>
                            <button type="button" :class="{ active: activeTab === 'faculties' }" @click="activeTab = 'faculties'">
                                <i class="bi bi-bank"></i> Faculdades
                                <span>{{ faculties.length }}</span>
                            </button>
                            <button type="button" :class="{ active: activeTab === 'materials' }" @click="activeTab = 'materials'">
                                <i class="bi bi-folder2-open"></i> Materiais
                                <span>{{ subjects.length }}</span>
                            </button>
                        </nav>

                        <div class="explore-search">
                            <i class="bi bi-search"></i>
                            <input v-model="search" type="search" :placeholder="activeTab === 'universities' ? 'Procurar universidade' : activeTab === 'faculties' ? 'Procurar faculdade' : 'Procurar disciplina'">
                        </div>
                    </section>

                    <!-- UNIVERSIDADES -->
                    <section v-if="activeTab === 'universities'" class="explore-section">
                        <div class="section-heading">
                            <div>
                                <h2>Grelha de universidades</h2>
                                <p>Escolha uma instituição para conhecer faculdades, cursos e exames.</p>
                            </div>
                            <span>{{ filteredUniversities.length }} instituições</span>
                        </div>

                        <div v-if="!filteredUniversities.length" class="empty-panel">
                            <i class="bi bi-buildings"></i>
                            <h3>Nenhuma universidade encontrada</h3>
                            <p>Tente outro termo de pesquisa.</p>
                        </div>

                        <div v-else class="row g-3">
                            <div v-for="university in filteredUniversities" :key="university.id" class="col-md-6 col-xl-4">
                                <article class="university-card" @click="goUniversity(university)">
                                    <div class="university-head">
                                        <div class="university-logo">
                                            <img
                                                v-if="universityLogo(university) && !failedLogos.includes(university.id)"
                                                :src="universityLogo(university)"
                                                :alt="university.name"
                                                @error="failedLogos.push(university.id)"
                                            >
                                            <span v-else>{{ university.short_name || university.name.slice(0, 3).toUpperCase() }}</span>
                                        </div>
                                        <span class="university-badge">{{ university.short_name || "UNIVERSIDADE" }}</span>
                                    </div>

                                    <h3>{{ university.name }}</h3>
                                    <p>{{ university.description || "Explore os cursos e as oportunidades desta instituição." }}</p>

                                    <div class="university-metrics">
                                        <span><strong>{{ universityFaculties(university.id).length }}</strong> faculdades</span>
                                        <span><strong>{{ universityCourses(university.id) }}</strong> cursos</span>
                                    </div>

                                    <div class="card-action">
                                        Explorar universidade
                                        <i class="bi bi-arrow-right"></i>
                                    </div>
                                </article>
                            </div>
                        </div>
                    </section>

                    <!-- FACULDADES -->
                    <section v-else-if="activeTab === 'faculties'" class="explore-section">
                        <div class="section-heading">
                            <div>
                                <h2>Lista de faculdades</h2>
                                <p>Todas as faculdades disponíveis, por universidade.</p>
                            </div>
                            <span>{{ filteredFaculties.length }} faculdades</span>
                        </div>

                        <div v-if="!filteredFaculties.length" class="empty-panel">
                            <i class="bi bi-bank"></i>
                            <h3>Nenhuma faculdade encontrada</h3>
                            <p>Tente outro termo de pesquisa.</p>
                        </div>

                        <div v-else class="row g-3">
                            <div v-for="faculty in filteredFaculties" :key="faculty.id" class="col-md-6 col-xl-4">
                                <article class="faculty-card" @click="goFaculty(faculty)">
                                    <span class="faculty-university">{{ faculty.university?.short_name || faculty.university?.name }}</span>
                                    <div class="faculty-icon"><i class="bi bi-bank2"></i></div>
                                    <h3>{{ faculty.name }}</h3>
                                    <p v-if="faculty.location"><i class="bi bi-geo-alt"></i> {{ faculty.location }}</p>
                                    <div class="faculty-foot">
                                        <span><strong>{{ faculty.courses?.length || 0 }}</strong> cursos</span>
                                        <i class="bi bi-arrow-right"></i>
                                    </div>
                                </article>
                            </div>
                        </div>
                    </section>

                    <!-- MATERIAIS -->
                    <section v-else id="materials-section" class="explore-section">
                        <div class="section-heading">
                            <div>
                                <h2>Materiais de apoio</h2>
                                <p>Escolha uma disciplina para abrir os materiais e continuar a estudar.</p>
                            </div>
                            <span>{{ filteredSubjects.length }} disciplinas</span>
                        </div>

                        <div v-if="!filteredSubjects.length" class="empty-panel">
                            <i class="bi bi-folder2-open"></i>
                            <h3>Nenhuma disciplina encontrada</h3>
                            <p>Tente outro termo de pesquisa.</p>
                        </div>

                        <div v-else class="subjects-grid">
                            <button v-for="subject in filteredSubjects" :key="subject.id" type="button" class="subject-chip" @click="goSubject(subject)">
                                <span>{{ subject.name.slice(0, 2).toUpperCase() }}</span>
                                <div>
                                    <strong>{{ subject.name }}</strong>
                                    <small>Abrir materiais e exames</small>
                                </div>
                                <i class="bi bi-arrow-right"></i>
                            </button>
                        </div>
                    </section>
                </template>
            </main>
        </div>
    </div>
</template>

<style scoped>
.client-dashboard { min-height: 100vh; background: #eef4f8; color: #1f2937; }
.dashboard-layout { display: flex; align-items: flex-start; }
.explore-content { flex: 1; min-width: 0; padding: 20px 22px 40px; }

.explore-hero { display: flex; justify-content: space-between; gap: 20px; align-items: center; padding: 24px 26px; border-radius: 18px; color: #fff; background: radial-gradient(circle at 88% 15%, rgba(49,156,142,.45), transparent 42%), linear-gradient(125deg, #102c45, #1c4a66 55%, #2d607e); }
.hero-eyebrow { display: inline-block; margin-bottom: 7px; color: #8fd8cf; font-size: .64rem; font-weight: 800; letter-spacing: 1.5px; }
.explore-hero h1 { margin: 0 0 7px; font-size: clamp(1.5rem, 2.4vw, 2rem); font-weight: 800; letter-spacing: -.3px; }
.explore-hero p { max-width: 680px; margin: 0; color: #d8e7f1; font-size: .84rem; line-height: 1.6; }
.hero-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 16px; }
.btn-hero { display: inline-flex; align-items: center; gap: 6px; border: 0; border-radius: 9px; padding: 9px 14px; font-size: .76rem; font-weight: 750; }
.btn-hero.primary { color: #173653; background: #fff; }
.btn-hero.ghost { color: #e8f4fa; border: 1px solid rgba(255,255,255,.28); background: transparent; }
.hero-date { display: flex; flex-direction: column; align-items: flex-end; gap: 2px; padding: 12px 15px; border: 1px solid rgba(255,255,255,.18); border-radius: 12px; background: rgba(255,255,255,.07); white-space: nowrap; }
.hero-date i { color: #8fd8cf; }
.hero-date span { font-size: .78rem; font-weight: 650; text-transform: capitalize; }
.hero-date small { color: #a8c6d8; font-size: .66rem; }

.stats-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; margin: 14px 0; }
.stat-tile { display: flex; align-items: center; gap: 10px; padding: 13px 15px; border: 1px solid #e0e9f0; border-radius: 13px; background: #fff; }
.stat-icon { display: grid; width: 36px; height: 36px; place-items: center; border-radius: 9px; font-size: .95rem; }
.stat-icon.blue { color: #2d607e; background: #eaf4fa; }
.stat-icon.teal { color: #1d7d72; background: #e8f7f4; }
.stat-icon.green { color: #198754; background: #e9f8ef; }
.stat-icon.amber { color: #b7791f; background: #fdf6e7; }
.stat-tile strong { display: block; color: #173653; font-size: 1.15rem; font-weight: 800; line-height: 1.1; }
.stat-tile small { color: #7a8f9f; font-size: .66rem; font-weight: 650; }

.solved-banner { display: flex; align-items: center; gap: 16px; padding: 16px 18px; margin-bottom: 14px; border: 1px solid #cfe3ec; border-radius: 14px; color: #fff; background: radial-gradient(circle at 92% 12%, rgba(49,156,142,.45), transparent 46%), linear-gradient(120deg, #173653, #2d607e); box-shadow: 0 12px 26px rgba(23,54,83,.13); }
.solved-banner.unlocked { background: radial-gradient(circle at 92% 12%, rgba(255,255,255,.22), transparent 46%), linear-gradient(120deg, #1d7d72, #319c8e); }
.solved-banner-icon { display: grid; width: 46px; height: 46px; flex: 0 0 auto; place-items: center; border-radius: 13px; background: rgba(255,255,255,.16); font-size: 1.25rem; }
.solved-banner-copy { flex: 1; min-width: 0; }
.solved-banner-label { display: block; margin-bottom: 3px; color: #8fd8cf; font-size: .6rem; font-weight: 800; letter-spacing: 1.3px; }
.solved-banner.unlocked .solved-banner-label { color: #d7f6ef; }
.solved-banner-copy h2 { margin: 0 0 3px; font-size: 1rem; font-weight: 800; }
.solved-banner-copy p { margin: 0; color: #d8e7f1; font-size: .76rem; line-height: 1.5; }
.solved-banner.unlocked .solved-banner-copy p { color: #e8faf6; }
.solved-banner-action { display: inline-flex; align-items: center; gap: 7px; flex: 0 0 auto; border: 0; border-radius: 10px; padding: 10px 15px; color: #173653; background: #fff; font-size: .76rem; font-weight: 750; }
.solved-banner-action:hover { background: #eef7fb; }

.explore-toolbar { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 10px; padding: 10px 12px; margin-bottom: 16px; border: 1px solid #e0e9f0; border-radius: 13px; background: #fff; }
.explore-tabs { display: flex; flex-wrap: wrap; gap: 4px; }
.explore-tabs button { display: inline-flex; align-items: center; gap: 6px; border: 0; border-radius: 8px; padding: 8px 11px; color: #5b7285; background: transparent; font-size: .74rem; font-weight: 700; }
.explore-tabs button span { padding: 1px 6px; border-radius: 999px; color: #7a8f9f; background: #eef3f7; font-size: .62rem; }
.explore-tabs button.active { color: #fff; background: #173653; }
.explore-tabs button.active span { color: #173653; background: #fff; }
.explore-search { display: flex; align-items: center; gap: 6px; min-width: 240px; padding: 7px 10px; border: 1px solid #dfe9f0; border-radius: 9px; }
.explore-search i { color: #8a9dae; }
.explore-search input { flex: 1; border: 0; outline: 0; color: #29445d; font-size: .78rem; }

.section-heading { display: flex; justify-content: space-between; align-items: flex-end; gap: 12px; margin-bottom: 12px; }
.section-heading h2 { margin: 0; color: #173653; font-size: 1.02rem; font-weight: 780; }
.section-heading p { margin: 3px 0 0; color: #7a8f9f; font-size: .74rem; }
.section-heading > span { color: #8a9dae; font-size: .7rem; font-weight: 650; }

.university-card { height: 100%; padding: 16px 17px; border: 1px solid #e0e9f0; border-radius: 14px; background: #fff; cursor: pointer; transition: .2s ease; }
.university-card:hover { transform: translateY(-4px); border-color: #b9d4e2; box-shadow: 0 14px 30px rgba(23,54,83,.09); }
.university-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; }
.university-logo { display: grid; width: 48px; height: 48px; place-items: center; overflow: hidden; border: 1px solid #e8eef3; border-radius: 11px; color: #2d607e; background: #f7fafc; font-size: .68rem; font-weight: 800; }
.university-logo img { width: 100%; height: 100%; object-fit: contain; padding: 4px; }
.university-badge { padding: 3px 8px; border-radius: 6px; color: #1d5f57; background: #eaf7f4; font-size: .6rem; font-weight: 800; letter-spacing: .5px; }
.university-card h3 { margin: 0 0 4px; color: #173653; font-size: .94rem; font-weight: 750; line-height: 1.3; }
.university-card p { min-height: 32px; margin: 0 0 10px; color: #7a8f9f; font-size: .72rem; line-height: 1.45; }
.university-metrics { display: flex; gap: 12px; padding-top: 9px; border-top: 1px solid #f0f4f7; color: #6c8294; font-size: .68rem; }
.university-metrics strong { color: #29445d; }
.card-action { display: flex; justify-content: space-between; align-items: center; margin-top: 11px; color: #2d607e; font-size: .7rem; font-weight: 750; }

.faculty-card { position: relative; height: 100%; padding: 15px 16px; border: 1px solid #e0e9f0; border-radius: 14px; background: #fff; cursor: pointer; transition: .18s ease; }
.faculty-card:hover { transform: translateY(-3px); border-color: #b9d4e2; box-shadow: 0 12px 26px rgba(23,54,83,.08); }
.faculty-university { display: inline-block; margin-bottom: 8px; padding: 2px 7px; border-radius: 5px; color: #2d607e; background: #eef5fa; font-size: .58rem; font-weight: 800; letter-spacing: .5px; }
.faculty-icon { display: grid; width: 34px; height: 34px; margin-bottom: 7px; place-items: center; border-radius: 9px; color: #1d7d72; background: #e9f7f4; }
.faculty-card h3 { margin: 0 0 4px; color: #173653; font-size: .86rem; font-weight: 750; line-height: 1.35; }
.faculty-card p { margin: 0 0 8px; color: #8a9dae; font-size: .68rem; }
.faculty-foot { display: flex; justify-content: space-between; align-items: center; padding-top: 8px; border-top: 1px solid #f0f4f7; color: #6c8294; font-size: .68rem; }
.faculty-foot strong { color: #29445d; }

.subjects-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 9px; }
.subject-chip { display: flex; align-items: center; gap: 9px; border: 1px solid #e0e9f0; border-radius: 11px; padding: 10px 11px; background: #fff; text-align: left; }
.subject-chip:hover { border-color: #9cc9c2; background: #f7fcfb; }
.subject-chip > span { display: grid; width: 32px; height: 32px; flex: 0 0 auto; place-items: center; border-radius: 8px; color: #1d7d72; background: #e9f7f4; font-size: .62rem; font-weight: 800; }
.subject-chip div { flex: 1; min-width: 0; }
.subject-chip strong { display: block; overflow: hidden; color: #29445d; font-size: .76rem; font-weight: 700; text-overflow: ellipsis; white-space: nowrap; }
.subject-chip small { color: #8a9dae; font-size: .62rem; }
.subject-chip i { color: #8a9dae; font-size: .7rem; }

.empty-panel { padding: 44px 20px; border: 1px dashed #d5e2ea; border-radius: 14px; background: #fff; text-align: center; }
.empty-panel i { color: #b9cad6; font-size: 1.8rem; }
.empty-panel h3 { margin: 8px 0 4px; color: #29445d; font-size: .96rem; font-weight: 750; }
.empty-panel p { margin: 0; color: #7a8f9f; font-size: .78rem; }
.loading-state { padding: 50px 20px; text-align: center; color: #6c8294; }
.loading-state p { margin: 8px 0 0; font-size: .8rem; }

@media (max-width: 1200px) {
    .stats-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .subjects-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}

@media (max-width: 992px) {
    .explore-content { padding: 14px 14px 36px; }
    .explore-hero { align-items: flex-start; flex-direction: column; }
    .hero-date { align-items: flex-start; }
}

@media (max-width: 575px) {
    .stats-grid { grid-template-columns: 1fr 1fr; }
    .subjects-grid { grid-template-columns: 1fr; }
    .explore-search { width: 100%; }
    .solved-banner { flex-direction: column; align-items: flex-start; }
    .solved-banner-action { width: 100%; justify-content: center; }
}
</style>
