<script setup>
import { computed, onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import api from "../../services/api.js";
import PublicAuthModal from "../../components/public/PublicAuthModal.vue";
import { useClientAuthStore } from "../../stores/clientAuthStore.js";

import img1 from "../../assets/1.jpeg";
import img2 from "../../assets/2.jpeg";
import img3 from "../../assets/3.jpeg";
import img4 from "../../assets/4.jpeg";
import img6 from "../../assets/6.jpeg";
import img7 from "../../assets/7.jpeg";

const router = useRouter();
const authStore = useClientAuthStore();

const authOpen = ref(false);

const stats = ref({ universities: 0, faculties: 0, courses: 0, subjects: 0, exams: 0 });
const promos = ref([]);
const activeVideo = ref(null);

// Vídeo de publicidade incluído no próprio site.
// (Aparece sempre, independentemente dos vídeos publicados no painel.)
const FEATURED_VIDEO = {
    id: "featured",
    title: "Publicidade ADMISSÃO MZ",
    description: "Conheça a ADMISSÃO MZ em menos de um minuto.",
    video_url: "/publicidade/video-publicidade.mp4",
    thumbnail_url: "",
    duration_seconds: 54
};

const promoVideos = computed(() => [FEATURED_VIDEO, ...promos.value]);

const youtubeId = (url) => {
    const match = String(url || "").match(/(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
    return match ? match[1] : "";
};

const videoThumbnail = (video) =>
    video.thumbnail_url || (youtubeId(video.video_url) ? `https://img.youtube.com/vi/${youtubeId(video.video_url)}/hqdefault.jpg` : "");

const activeEmbed = computed(() => (activeVideo.value ? youtubeId(activeVideo.value.video_url) : ""));

const loadPublicData = async () => {
    try {
        const [statsResponse, promosResponse] = await Promise.all([
            api.get("/public/stats"),
            api.get("/promo-videos/published")
        ]);
        stats.value = statsResponse.data;
        promos.value = promosResponse.data.videos || [];
    } catch (error) {
        console.error("Erro ao carregar dados públicos:", error);
    }
};

const openExams = () => {
    if (authStore.isAuthenticated) {
        router.push({ name: "ClientExams" });
        return;
    }

    authOpen.value = true;
};

const goAfterAuth = () => {
    authOpen.value = false;
    router.push({ name: "ClientExams" });
};

const scrollToPromos = () => document.getElementById("promo-videos")?.scrollIntoView({ behavior: "smooth" });

const openVideo = (video) => { activeVideo.value = video; document.body.style.overflow = "hidden"; };
const closeVideo = () => { activeVideo.value = null; document.body.style.overflow = ""; };

onMounted(loadPublicData);


const goToRegister = () => {

    router.push({
        name: "ClientRegister"
    });

};


const goToUniversities = () => {

    router.push({
        name: "Universities"
    });

};


const goToAssistant = () => {

    router.push({
        name: "Assistant"
    });

};
</script>


<template>

    <div class="home">


        <!-- ================================================= -->
        <!-- HERO -->
        <!-- ================================================= -->

        <section class="hero-section">

            <div
                id="homeCarousel"
                class="carousel slide carousel-fade"
                data-bs-ride="carousel"
            >


                <!-- INDICATORS -->

                <div class="carousel-indicators">

                    <button
                        type="button"
                        data-bs-target="#homeCarousel"
                        data-bs-slide-to="0"
                        class="active"
                    ></button>

                    <button
                        type="button"
                        data-bs-target="#homeCarousel"
                        data-bs-slide-to="1"
                    ></button>

                    <button
                        type="button"
                        data-bs-target="#homeCarousel"
                        data-bs-slide-to="2"
                    ></button>

                    <button
                        type="button"
                        data-bs-target="#homeCarousel"
                        data-bs-slide-to="3"
                    ></button>

                    <button
                        type="button"
                        data-bs-target="#homeCarousel"
                        data-bs-slide-to="4"
                    ></button>

                </div>


                <!-- SLIDES -->

                <div class="carousel-inner">


                    <!-- SLIDE 1 -->

                    <div class="carousel-item active">

                        <img
                            :src="img1"
                            class="hero-image"
                            alt="Estudantes universitários"
                        >

                        <div class="hero-overlay"></div>

                        <div class="hero-content">

                            <div class="container">

                                <div class="hero-text">

                                    <span class="hero-badge">
                                        <i class="bi bi-stars me-1"></i>
                                        O seu futuro começa aqui
                                    </span>

                                    <h1>
                                        Prepare-se hoje
                                        para conquistar
                                        <span>o seu amanhã.</span>
                                    </h1>

                                    <p>
                                        O ADMISSÃO MZ ajuda estudantes
                                        a conhecer universidades, cursos,
                                        disciplinas e preparar-se para
                                        os exames de admissão.
                                    </p>

                                    <div class="hero-buttons">

                                        <button
                                            class="btn btn-primary btn-lg"
                                            @click="goToRegister"
                                        >
                                            <i class="bi bi-person-plus me-2"></i>
                                            Criar conta
                                        </button>

                                        <button
                                            class="btn btn-light btn-lg"
                                            @click="goToUniversities"
                                        >
                                            Explorar universidades
                                            <i class="bi bi-arrow-right ms-2"></i>
                                        </button>

                                    </div>

                                </div>

                            </div>

                        </div>

                    </div>


                    <!-- SLIDE 2 -->

                    <div class="carousel-item">

                        <img
                            :src="img2"
                            class="hero-image"
                            alt="Grupo de estudantes estudando"
                        >

                        <div class="hero-overlay"></div>

                        <div class="hero-content">

                            <div class="container">

                                <div class="hero-text">

                                    <span class="hero-badge">
                                        <i class="bi bi-people-fill me-1"></i>
                                        Aprender juntos
                                    </span>

                                    <h1>
                                        Conhecimento,
                                        preparação e
                                        <span>confiança.</span>
                                    </h1>

                                    <p>
                                        Encontre conteúdos, disciplinas,
                                        tópicos e exames para tornar a sua
                                        preparação mais organizada.
                                    </p>

                                    <div class="hero-buttons">

                                        <button
                                            class="btn btn-primary btn-lg"
                                            @click="goToUniversities"
                                        >
                                            Ver universidades
                                        </button>

                                        <button
                                            class="btn btn-light btn-lg"
                                            @click="goToAssistant"
                                        >
                                            <i class="bi bi-robot me-2"></i>
                                            Falar com assistente
                                        </button>

                                    </div>

                                </div>

                            </div>

                        </div>

                    </div>


                    <!-- SLIDE 3 -->

                    <div class="carousel-item">

                        <img
                            :src="img3"
                            class="hero-image"
                            alt="Estudantes no campus universitário"
                        >

                        <div class="hero-overlay"></div>

                        <div class="hero-content">

                            <div class="container">

                                <div class="hero-text">

                                    <span class="hero-badge">
                                        <i class="bi bi-mortarboard-fill me-1"></i>
                                        Oportunidades académicas
                                    </span>

                                    <h1>
                                        Descubra o curso
                                        que pode transformar
                                        <span>o seu futuro.</span>
                                    </h1>

                                    <p>
                                        Explore universidades e conheça
                                        as oportunidades disponíveis antes
                                        de tomar a sua decisão.
                                    </p>

                                    <div class="hero-buttons">

                                        <button
                                            class="btn btn-primary btn-lg"
                                            @click="goToUniversities"
                                        >
                                            Explorar agora
                                        </button>

                                    </div>

                                </div>

                            </div>

                        </div>

                    </div>


                    <!-- SLIDE 4 -->

                    <div class="carousel-item">

                        <img
                            :src="img6"
                            class="hero-image"
                            alt="Estudantes a estudar em conjunto no campus"
                        >

                        <div class="hero-overlay"></div>

                        <div class="hero-content">

                            <div class="container">

                                <div class="hero-text">

                                    <span class="hero-badge">
                                        <i class="bi bi-people-fill me-1"></i>
                                        Preparação em conjunto
                                    </span>

                                    <h1>
                                        Estude com quem
                                        partilha o mesmo
                                        <span>objetivo.</span>
                                    </h1>

                                    <p>
                                        Organize a preparação por disciplina
                                        e tópico e acompanhe a sua evolução,
                                        passo a passo.
                                    </p>

                                    <div class="hero-buttons">

                                        <button
                                            class="btn btn-primary btn-lg"
                                            @click="goToRegister"
                                        >
                                            <i class="bi bi-person-plus me-2"></i>
                                            Criar conta
                                        </button>

                                        <button
                                            class="btn btn-light btn-lg"
                                            @click="openExams"
                                        >
                                            Ver exames
                                            <i class="bi bi-arrow-right ms-2"></i>
                                        </button>

                                    </div>

                                </div>

                            </div>

                        </div>

                    </div>


                    <!-- SLIDE 5 -->

                    <div class="carousel-item">

                        <img
                            :src="img7"
                            class="hero-image"
                            alt="Estudantes a estudar ao ar livre em Maputo"
                        >

                        <div class="hero-overlay"></div>

                        <div class="hero-content">

                            <div class="container">

                                <div class="hero-text">

                                    <span class="hero-badge">
                                        <i class="bi bi-mortarboard-fill me-1"></i>
                                        Do estudo à conquista
                                    </span>

                                    <h1>
                                        A informação certa
                                        leva-o mais
                                        <span>longe.</span>
                                    </h1>

                                    <p>
                                        Universidades, cursos e exames
                                        resolvidos reunidos num só lugar,
                                        para decidir com confiança.
                                    </p>

                                    <div class="hero-buttons">

                                        <button
                                            class="btn btn-primary btn-lg"
                                            @click="goToUniversities"
                                        >
                                            Explorar universidades
                                            <i class="bi bi-arrow-right ms-2"></i>
                                        </button>

                                    </div>

                                </div>

                            </div>

                        </div>

                    </div>

                </div>


                <!-- CONTROLS -->

                <button
                    class="carousel-control-prev"
                    type="button"
                    data-bs-target="#homeCarousel"
                    data-bs-slide="prev"
                >

                    <span
                        class="carousel-control-prev-icon"
                    ></span>

                </button>


                <button
                    class="carousel-control-next"
                    type="button"
                    data-bs-target="#homeCarousel"
                    data-bs-slide="next"
                >

                    <span
                        class="carousel-control-next-icon"
                    ></span>

                </button>

            </div>

        </section>


        <!-- ================================================= -->
        <!-- INTRO -->
        <!-- ================================================= -->

        <section class="intro-section">

            <div class="container">

                <div class="section-heading">

                    <span>
                        ADMISSÃO MZ
                    </span>

                    <h2>
                        Uma plataforma criada para
                        ajudar a preparar o seu futuro.
                    </h2>

                    <p>
                        Centralizamos informação académica e ferramentas
                        de preparação num único espaço digital.
                    </p>

                </div>


                <!-- CARDS -->

                <div class="row g-4">


                    <div class="col-md-6 col-lg-3">

                        <div class="feature-card">

                            <div class="feature-icon blue">

                                <i class="bi bi-building"></i>

                            </div>

                            <h4>
                                Universidades
                            </h4>

                            <p>
                                Conheça universidades e explore
                                as oportunidades académicas disponíveis.
                            </p>

                            <span class="feature-count">
                                {{ stats.universities }} universidade{{ stats.universities === 1 ? "" : "s" }}
                            </span>

                        </div>

                    </div>


                    <div class="col-md-6 col-lg-3">

                        <div class="feature-card">

                            <div class="feature-icon purple">

                                <i class="bi bi-book"></i>

                            </div>

                            <h4>
                                Cursos
                            </h4>

                            <p>
                                Descubra cursos e conheça as áreas
                                de formação disponíveis.
                            </p>

                            <span class="feature-count">
                                {{ stats.courses }} curso{{ stats.courses === 1 ? "" : "s" }}
                            </span>

                        </div>

                    </div>


                    <div class="col-md-6 col-lg-3">

                        <button type="button" class="feature-card feature-card-video" @click="openExams">

                            <div class="feature-icon orange">

                                <i class="bi bi-file-earmark-text"></i>

                            </div>

                            <h4>
                                Exames
                            </h4>

                            <p>
                                Prepare-se através de exames e
                                questões organizadas por disciplina.
                            </p>

                            <span class="feature-count">
                                {{ stats.exams }} exame{{ stats.exams === 1 ? "" : "s" }}
                                <i class="bi bi-arrow-right"></i>
                            </span>

                        </button>

                    </div>


                    <div class="col-md-6 col-lg-3">

                        <button type="button" class="feature-card feature-card-video" @click="scrollToPromos">

                            <div class="feature-icon green">

                                <i class="bi bi-play-btn"></i>

                            </div>

                            <h4>
                                Demonstrações
                            </h4>

                            <p>
                                Veja em poucos minutos como funciona
                                um exame e a plataforma por dentro.
                            </p>

                            <span class="feature-count">
                                {{ promoVideos.length ? `${promoVideos.length} vídeo${promoVideos.length === 1 ? "" : "s"}` : "Vídeos em breve" }}
                            </span>

                        </button>

                    </div>

                </div>

            </div>

        </section>


        <!-- ================================================= -->
        <!-- MINI VÍDEOS PROMOCIONAIS -->
        <!-- ================================================= -->

        <section v-if="promoVideos.length" id="promo-videos" class="promo-section">

            <div class="container">

                <div class="section-heading">

                    <span>
                        VEJA COMO FUNCIONA
                    </span>

                    <h2>
                        A plataforma em poucos minutos.
                    </h2>

                    <p>
                        Demonstrações curtas do exame, dos painéis e de tudo
                        o que pode fazer na ADMISSÃO MZ.
                    </p>

                </div>

                <div class="row g-4">

                    <div v-for="video in promoVideos" :key="video.id" class="col-md-6 col-lg-4">

                        <button type="button" class="promo-card" @click="openVideo(video)">

                            <span class="promo-thumb" :style="videoThumbnail(video) ? { backgroundImage: `url('${videoThumbnail(video)}')` } : {}">
                                <span class="promo-play"><i class="bi bi-play-fill"></i></span>
                                <span class="promo-duration">
                                    {{ Math.floor(video.duration_seconds / 60) }}:{{ String(video.duration_seconds % 60).padStart(2, "0") }}
                                </span>
                            </span>

                            <span class="promo-body">
                                <strong>{{ video.title }}</strong>
                                <small>{{ video.description || "Demonstração ADMISSÃO MZ" }}</small>
                            </span>

                        </button>

                    </div>

                </div>

            </div>

        </section>


        <!-- ================================================= -->
        <!-- SOBRE -->
        <!-- ================================================= -->

        <section class="about-section">

            <div class="container">

                <div class="row align-items-center g-5">


                    <div class="col-lg-6">

                        <div class="about-image-wrapper">

                            <img
                                :src="img4"
                                alt="Estudantes graduados"
                            >

                            <div class="experience-card">

                                <strong>
                                    ADMISSÃO MZ
                                </strong>

                                <span>
                                    Educação e preparação
                                </span>

                            </div>

                        </div>

                    </div>


                    <div class="col-lg-6">

                        <span class="section-label">
                            SOBRE A PLATAFORMA
                        </span>

                        <h2>
                            Informação académica
                            mais próxima do estudante.
                        </h2>

                        <p>
                            O ADMISSÃO MZ nasce com o objetivo de facilitar
                            o acesso dos estudantes à informação necessária
                            para conhecer e preparar o seu percurso académico.
                        </p>

                        <p>
                            A plataforma reúne universidades, cursos,
                            disciplinas, tópicos e exames num ambiente
                            digital simples e acessível.
                        </p>


                        <div class="about-list">

                            <div>

                                <i class="bi bi-check-circle-fill"></i>

                                Informação organizada

                            </div>

                            <div>

                                <i class="bi bi-check-circle-fill"></i>

                                Preparação para exames

                            </div>

                            <div>

                                <i class="bi bi-check-circle-fill"></i>

                                Acesso digital

                            </div>

                            <div>

                                <i class="bi bi-check-circle-fill"></i>

                                Assistente online

                            </div>

                        </div>

                    </div>

                </div>

            </div>

        </section>


        <!-- ================================================= -->
        <!-- COMO FUNCIONA -->
        <!-- ================================================= -->

        <section class="steps-section">

            <div class="container">

                <div class="section-heading">

                    <span>
                        COMO FUNCIONA
                    </span>

                    <h2>
                        Comece a sua preparação
                        em poucos passos.
                    </h2>

                </div>


                <div class="row g-4">


                    <div class="col-md-6 col-lg-3">

                        <div class="step-card">

                            <div class="step-number">
                                01
                            </div>

                            <i class="bi bi-person-plus"></i>

                            <h4>
                                Crie a sua conta
                            </h4>

                            <p>
                                Registe-se gratuitamente na plataforma.
                            </p>

                        </div>

                    </div>


                    <div class="col-md-6 col-lg-3">

                        <div class="step-card">

                            <div class="step-number">
                                02
                            </div>

                            <i class="bi bi-building"></i>

                            <h4>
                                Explore universidades
                            </h4>

                            <p>
                                Conheça universidades e cursos.
                            </p>

                        </div>

                    </div>


                    <div class="col-md-6 col-lg-3">

                        <div class="step-card">

                            <div class="step-number">
                                03
                            </div>

                            <i class="bi bi-journal-check"></i>

                            <h4>
                                Prepare-se
                            </h4>

                            <p>
                                Estude disciplinas, tópicos e questões.
                            </p>

                        </div>

                    </div>


                    <div class="col-md-6 col-lg-3">

                        <div class="step-card">

                            <div class="step-number">
                                04
                            </div>

                            <i class="bi bi-trophy"></i>

                            <h4>
                                Acompanhe o progresso
                            </h4>

                            <p>
                                Consulte os seus resultados e evolução.
                            </p>

                        </div>

                    </div>

                </div>

            </div>

        </section>


        <!-- ================================================= -->
        <!-- CTA -->
        <!-- ================================================= -->

        <section class="cta-section">

            <div class="container">

                <div class="cta-content">

                    <div>

                        <span>
                            ESTÁ PRONTO?
                        </span>

                        <h2>
                            Comece hoje a construir
                            o seu próximo passo.
                        </h2>

                        <p>
                            Crie a sua conta e explore
                            o universo académico do ADMISSÃO MZ.
                        </p>

                    </div>

                    <button
                        class="btn btn-light btn-lg"
                        @click="goToRegister"
                    >

                        Criar minha conta

                        <i class="bi bi-arrow-right ms-2"></i>

                    </button>

                </div>

            </div>

        </section>

        <div v-if="activeVideo" class="promo-modal" role="dialog" aria-modal="true" @click.self="closeVideo">
            <div class="promo-modal-card">
                <button type="button" class="promo-modal-close" aria-label="Fechar vídeo" @click="closeVideo">
                    <i class="bi bi-x-lg"></i>
                </button>

                <div class="promo-modal-player">
                    <iframe
                        v-if="activeEmbed"
                        :src="`https://www.youtube.com/embed/${activeEmbed}?autoplay=1`"
                        title="Vídeo promocional"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowfullscreen
                    ></iframe>
                    <video v-else :src="activeVideo.video_url" :poster="activeVideo.thumbnail_url || undefined" controls autoplay></video>
                </div>

                <div class="promo-modal-body">
                    <h3>{{ activeVideo.title }}</h3>
                    <p>{{ activeVideo.description }}</p>
                </div>
            </div>
        </div>

        <PublicAuthModal
            :open="authOpen"
            title="Entre para praticar os exames"
            message="Crie a sua conta gratuita para aceder aos exames, gabaritos e resultados."
            @close="authOpen = false"
            @authenticated="goAfterAuth"
        />

    </div>

</template>


<style scoped>

.home {

    overflow: hidden;

}


/* ================================================= */
/* HERO */
/* ================================================= */

.hero-section {

    position: relative;

}

.hero-image {

    width: 100%;

    height: 680px;

    object-fit: cover;

}

.hero-overlay {

    position: absolute;

    inset: 0;

    background:
        linear-gradient(
            90deg,
            rgba(7, 24, 48, 0.88),
            rgba(7, 24, 48, 0.55),
            rgba(7, 24, 48, 0.15)
        );

}

.hero-content {

    position: absolute;

    inset: 0;

    display: flex;

    align-items: center;

}

.hero-text {

    max-width: 720px;

    color: white;

}

.hero-badge {

    display: inline-block;

    padding: 8px 15px;

    border-radius: 30px;

    background:
        rgba(255,255,255,0.15);

    border:
        1px solid rgba(255,255,255,0.25);

    backdrop-filter: blur(10px);

    margin-bottom: 20px;

    font-size: 14px;

}

.hero-text h1 {

    font-size: clamp(42px, 5vw, 68px);

    font-weight: 800;

    line-height: 1.05;

    margin-bottom: 25px;

}

.hero-text h1 span {

    color: #69a7ff;

}

.hero-text p {

    font-size: 18px;

    line-height: 1.7;

    max-width: 620px;

    color: rgba(255,255,255,0.88);

}

.hero-buttons {

    display: flex;

    gap: 12px;

    flex-wrap: wrap;

    margin-top: 30px;

}

.hero-buttons .btn {

    border-radius: 12px;

    padding: 12px 22px;

    font-weight: 600;

}


/* ================================================= */
/* SECTIONS */
/* ================================================= */

.intro-section,
.steps-section {

    padding: 90px 0;

}

.section-heading {

    text-align: center;

    max-width: 750px;

    margin:
        0 auto 55px;

}

.section-heading span,
.section-label {

    color: #2d607e;

    font-size: 13px;

    font-weight: 800;

    letter-spacing: 1.5px;

}

.section-heading h2,
.about-section h2 {

    font-size: 40px;

    font-weight: 800;

    color: #101828;

    margin:
        10px 0 15px;

}

.section-heading p {

    color: #667085;

    font-size: 17px;

}


/* ================================================= */
/* FEATURE CARDS */
/* ================================================= */

.feature-card {

    height: 100%;

    padding: 30px;

    border-radius: 18px;

    background: white;

    border:
        1px solid #eaecf0;

    transition:
        transform 0.25s,
        box-shadow 0.25s;

}

.feature-card:hover {

    transform: translateY(-8px);

    box-shadow:
        0 18px 45px rgba(16,24,40,0.1);

}

.feature-icon {

    width: 58px;

    height: 58px;

    border-radius: 15px;

    display: flex;

    align-items: center;

    justify-content: center;

    font-size: 25px;

    margin-bottom: 20px;

}

.feature-icon.blue {

    background: #eaf4f8;

    color: #2d607e;

}

.feature-icon.purple {

    background: #f0eaff;

    color: #319c8e;

}

.feature-icon.orange {

    background: #eaf4f8;

    color: #fd7e14;

}

.feature-icon.green {

    background: #e5f8ee;

    color: #198754;

}

.feature-card h4 {

    font-weight: 700;

}

.feature-card p {

    color: #667085;

    line-height: 1.7;

    margin: 0;

}

.feature-count {

    display: inline-flex;

    align-items: center;

    gap: 5px;

    margin-top: 14px;

    padding: 4px 10px;

    border-radius: 999px;

    color: #1d5f57;

    background: #e9f7f3;

    font-size: 0.7rem;

    font-weight: 750;

}

.feature-count-button {

    border: 0;

}

.feature-card-video {

    display: block;

    width: 100%;

    text-align: left;

    cursor: pointer;

}

.promo-section {

    padding: 90px 0;

    background: #f8fafc;

}

.promo-card {

    display: block;

    width: 100%;

    height: 100%;

    overflow: hidden;

    padding: 0;

    border: 1px solid #e6edf2;

    border-radius: 16px;

    background: #fff;

    text-align: left;

    box-shadow: 0 10px 30px rgba(16,24,40,0.06);

    transition: 0.22s ease;

}

.promo-card:hover {

    transform: translateY(-5px);

    box-shadow: 0 18px 40px rgba(16,24,40,0.12);

}

.promo-thumb {

    position: relative;

    display: block;

    aspect-ratio: 16 / 9;

    background: linear-gradient(135deg, #173653, #319c8e);

    background-size: cover;

    background-position: center;

}

.promo-thumb::after {

    position: absolute;

    inset: 0;

    background: rgba(10, 26, 40, 0.18);

    content: "";

}

.promo-play {

    position: absolute;

    top: 50%;

    left: 50%;

    z-index: 1;

    display: grid;

    width: 54px;

    height: 54px;

    place-items: center;

    border-radius: 50%;

    color: #173653;

    background: rgba(255, 255, 255, 0.94);

    font-size: 1.4rem;

    transform: translate(-50%, -50%);

}

.promo-duration {

    position: absolute;

    right: 10px;

    bottom: 10px;

    z-index: 1;

    padding: 2px 7px;

    border-radius: 6px;

    color: #fff;

    background: rgba(0, 0, 0, 0.62);

    font-size: 0.68rem;

    font-weight: 700;

}

.promo-body {

    display: block;

    padding: 16px 18px 18px;

}

.promo-body strong {

    display: block;

    color: #173653;

    font-size: 0.96rem;

    font-weight: 750;

}

.promo-body small {

    display: block;

    margin-top: 4px;

    color: #6c8294;

    font-size: 0.78rem;

    line-height: 1.5;

}

.promo-modal {

    position: fixed;

    inset: 0;

    z-index: 3000;

    display: grid;

    place-items: center;

    padding: 20px;

    background: rgba(7, 24, 40, 0.72);

    backdrop-filter: blur(5px);

}

.promo-modal-card {

    position: relative;

    width: 100%;

    max-width: 860px;

    overflow: hidden;

    border-radius: 18px;

    background: #fff;

}

.promo-modal-close {

    position: absolute;

    top: 10px;

    right: 10px;

    z-index: 2;

    display: grid;

    width: 34px;

    height: 34px;

    place-items: center;

    border: 0;

    border-radius: 50%;

    color: #173653;

    background: rgba(255, 255, 255, 0.92);

}

.promo-modal-player {

    aspect-ratio: 16 / 9;

    background: #071828;

}

.promo-modal-player iframe,

.promo-modal-player video {

    display: block;

    width: 100%;

    height: 100%;

    border: 0;

}

.promo-modal-body {

    padding: 16px 20px 20px;

}

.promo-modal-body h3 {

    margin-bottom: 4px;

    color: #173653;

    font-size: 1.1rem;

    font-weight: 750;

}

.promo-modal-body p {

    margin: 0;

    color: #6c8294;

    font-size: 0.84rem;

}


/* ================================================= */
/* ABOUT */
/* ================================================= */

.about-section {

    padding: 100px 0;

    background: #f8fafc;

}

.about-section h2 {

    text-align: left;

}

.about-section p {

    color: #667085;

    line-height: 1.8;

}

.about-image-wrapper {

    position: relative;

}

.about-image-wrapper img {

    width: 100%;

    height: 480px;

    object-fit: cover;

    border-radius: 25px;

}

.experience-card {

    position: absolute;

    bottom: 25px;

    right: -20px;

    background: white;

    padding: 20px 25px;

    border-radius: 15px;

    box-shadow:
        0 15px 40px rgba(0,0,0,0.12);

    display: flex;

    flex-direction: column;

}

.experience-card strong {

    color: #2d607e;

}

.experience-card span {

    color: #667085;

    font-size: 13px;

}

.about-list {

    margin-top: 25px;

    display: grid;

    grid-template-columns: 1fr 1fr;

    gap: 14px;

}

.about-list div {

    color: #344054;

    font-weight: 600;

}

.about-list i {

    color: #198754;

    margin-right: 8px;

}


/* ================================================= */
/* STEPS */
/* ================================================= */

.step-card {

    position: relative;

    padding: 30px;

    height: 100%;

    border:
        1px solid #eaecf0;

    border-radius: 18px;

    background: white;

}

.step-number {

    position: absolute;

    top: 20px;

    right: 20px;

    color: #d0d5dd;

    font-weight: 800;

}

.step-card > i {

    display: block;

    font-size: 30px;

    color: #2d607e;

    margin-bottom: 20px;

}

.step-card h4 {

    font-weight: 700;

}

.step-card p {

    color: #667085;

    margin: 0;

}


/* ================================================= */
/* CTA */
/* ================================================= */

.cta-section {

    padding: 70px 0;

    background:
        linear-gradient(
            135deg,
            #2d607e,
            #234d68
        );

}

.cta-content {

    display: flex;

    align-items: center;

    justify-content: space-between;

    gap: 30px;

    color: white;

}

.cta-content span {

    font-size: 13px;

    font-weight: 800;

    letter-spacing: 1.5px;

    opacity: 0.8;

}

.cta-content h2 {

    font-size: 38px;

    font-weight: 800;

    margin:
        8px 0;

}

.cta-content p {

    margin: 0;

    opacity: 0.85;

}


/* ================================================= */
/* MOBILE */
/* ================================================= */

@media (max-width: 767px) {

    .hero-image {

        height: 620px;

    }

    .hero-text h1 {

        font-size: 42px;

    }

    .hero-text p {

        font-size: 16px;

    }

    .hero-content {

        padding:
            30px 0;

    }

    .section-heading h2,
    .about-section h2 {

        font-size: 32px;

    }

    .about-image-wrapper img {

        height: 350px;

    }

    .experience-card {

        right: 15px;

    }

    .about-list {

        grid-template-columns: 1fr;

    }

    .cta-content {

        flex-direction: column;

        align-items: flex-start;

    }

    .cta-content h2 {

        font-size: 30px;

    }

}

</style>

