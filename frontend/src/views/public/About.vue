<script setup>
// =====================================================
// SOBRE NÓS
// Conteúdo do documento institucional da Admissão MZ
// (missão, visão e valores).
// =====================================================

const values = [
    {
        icon: "bi-people",
        title: "Igualdade de oportunidades",
        text: "Acreditamos que todos os estudantes merecem acesso a ferramentas de preparação de qualidade."
    },
    {
        icon: "bi-award",
        title: "Excelência",
        text: "Procuramos oferecer conteúdos fiáveis, organizados e orientados para a aprendizagem."
    },
    {
        icon: "bi-lightbulb",
        title: "Inovação",
        text: "Utilizamos a tecnologia para tornar a preparação mais simples, interactiva e eficaz."
    },
    {
        icon: "bi-heart",
        title: "Compromisso com o estudante",
        text: "Colocamos as necessidades, dificuldades e conquistas dos estudantes no centro da nossa actuação."
    },
    {
        icon: "bi-shield-check",
        title: "Integridade",
        text: "Valorizamos a transparência, a responsabilidade e o rigor na disponibilização dos conteúdos."
    },
    {
        icon: "bi-globe-africa",
        title: "Inclusão",
        text: "Trabalhamos para aproximar as oportunidades educativas dos estudantes de todas as regiões de Moçambique."
    }
];

const toolset = [
    { icon: "bi-journal-check", label: "Exames de admissão de anos anteriores" },
    { icon: "bi-patch-check", label: "Respostas oficiais validadas" },
    { icon: "bi-clipboard-data", label: "Simulados personalizados" },
    { icon: "bi-graph-up-arrow", label: "Acompanhamento do desempenho" }
];
</script>

<template>
    <div class="about-page">

        <!-- ================================================= -->
        <!-- HERO                                              -->
        <!-- ================================================= -->

        <section class="about-hero">
            <div class="hero-decoration hero-decoration-one"></div>
            <div class="hero-decoration hero-decoration-two"></div>

            <div class="container position-relative">
                <div class="row justify-content-center text-center">
                    <div class="col-lg-8">

                        <div class="hero-icon">
                            <i class="bi bi-info-circle-fill"></i>
                        </div>

                        <span class="hero-badge">
                            <i class="bi bi-people me-2"></i>
                            SOBRE NÓS
                        </span>

                        <h1 class="hero-title">
                            Conheça a Admissão MZ
                            <span>Preparação para o seu futuro</span>
                        </h1>

                        <p class="hero-description">
                            Uma plataforma digital moçambicana criada para transformar
                            a forma como os estudantes se preparam para conquistar
                            uma vaga na universidade.
                        </p>

                    </div>
                </div>
            </div>
        </section>


        <!-- ================================================= -->
        <!-- QUEM SOMOS                                        -->
        <!-- ================================================= -->

        <section class="about-content">
            <div class="container">

                <div class="row g-4 align-items-stretch">

                    <div class="col-lg-7">
                        <article class="panel story-panel h-100">

                            <span class="panel-eyebrow">QUEM SOMOS</span>

                            <h2>O que é a Admissão MZ?</h2>

                            <p>
                                A Admissão MZ é uma plataforma digital moçambicana de
                                preparação para os exames de admissão ao ensino superior,
                                criada com o propósito de transformar a forma como os
                                estudantes se preparam para conquistar uma vaga na
                                universidade.
                            </p>

                            <p>
                                Acreditamos que o talento não deve ser limitado pela falta
                                de acesso a materiais de estudo, pela distância geográfica
                                ou pelas condições económicas. Cada estudante merece a
                                oportunidade de se preparar com confiança, desenvolver as
                                suas capacidades e lutar pelos seus sonhos.
                            </p>

                            <p>
                                Por isso, reunimos num único espaço digital exames de
                                admissão de anos anteriores, respostas oficiais validadas,
                                simulados personalizados e ferramentas de acompanhamento do
                                desempenho, permitindo que cada estudante identifique as
                                suas dificuldades, fortaleça os seus conhecimentos e
                                acompanhe a sua evolução.
                            </p>

                            <p class="story-highlight">
                                Mais do que preparar para um exame, queremos ajudar a
                                construir futuros.
                            </p>

                        </article>
                    </div>

                    <div class="col-lg-5">
                        <article class="panel toolset-panel h-100">

                            <span class="panel-eyebrow">O QUE ENCONTRA AQUI</span>

                            <h2>Tudo num único espaço</h2>

                            <ul class="toolset-list">
                                <li
                                    v-for="item in toolset"
                                    :key="item.label"
                                >
                                    <span class="toolset-icon">
                                        <i class="bi" :class="item.icon"></i>
                                    </span>

                                    <span>{{ item.label }}</span>
                                </li>
                            </ul>

                        </article>
                    </div>

                </div>


                <!-- ========================================= -->
                <!-- MISSÃO E VISÃO                            -->
                <!-- ========================================= -->

                <div class="row g-4 mt-1">

                    <div class="col-md-6">
                        <article class="panel purpose-panel mission-panel h-100">

                            <span class="purpose-icon mission">
                                <i class="bi bi-bullseye"></i>
                            </span>

                            <span class="panel-eyebrow">A NOSSA MISSÃO</span>

                            <h2>Democratizar o acesso</h2>

                            <p>
                                Democratizar o acesso à preparação para o ensino superior
                                em Moçambique, disponibilizando uma plataforma digital
                                acessível, inovadora e de qualidade, que permita aos
                                estudantes estudar, praticar, avaliar os seus conhecimentos
                                e superar as suas dificuldades, independentemente da sua
                                localização ou condição socioeconómica.
                            </p>

                            <p>
                                Trabalhamos para que cada estudante tenha melhores
                                ferramentas para transformar o esforço em conhecimento,
                                a preparação em confiança e os seus sonhos em
                                oportunidades reais.
                            </p>

                        </article>
                    </div>

                    <div class="col-md-6">
                        <article class="panel purpose-panel vision-panel h-100">

                            <span class="purpose-icon vision">
                                <i class="bi bi-eye"></i>
                            </span>

                            <span class="panel-eyebrow">A NOSSA VISÃO</span>

                            <h2>Ser a referência</h2>

                            <p>
                                Ser a plataforma digital de referência em Moçambique na
                                preparação para os exames de admissão ao ensino superior,
                                reconhecida pela inovação, qualidade, acessibilidade e pelo
                                contributo para o sucesso académico dos estudantes.
                            </p>

                            <p>
                                Ambicionamos construir um futuro em que qualquer jovem
                                moçambicano, esteja numa grande cidade ou numa comunidade
                                distante, possa encontrar as ferramentas necessárias para
                                desenvolver o seu potencial e preparar-se para ingressar
                                na universidade.
                            </p>

                        </article>
                    </div>

                </div>


                <!-- ========================================= -->
                <!-- VALORES                                   -->
                <!-- ========================================= -->

                <div class="values-header text-center">
                    <span class="panel-eyebrow">OS NOSSOS VALORES</span>
                    <h2>O que nos guia todos os dias</h2>
                </div>

                <div class="row g-4">

                    <div
                        v-for="value in values"
                        :key="value.title"
                        class="col-md-6 col-lg-4"
                    >
                        <article class="value-card h-100">

                            <span class="value-icon">
                                <i class="bi" :class="value.icon"></i>
                            </span>

                            <h3>{{ value.title }}</h3>

                            <p>{{ value.text }}</p>

                        </article>
                    </div>

                </div>


                <!-- ========================================= -->
                <!-- COMPROMISSO                               -->
                <!-- ========================================= -->

                <article class="commitment-panel">

                    <div class="row align-items-center g-4">

                        <div class="col-lg-8">

                            <span class="panel-eyebrow light">O NOSSO COMPROMISSO</span>

                            <h2>Estamos presentes nessa caminhada</h2>

                            <p>
                                Sabemos que, por detrás de cada exame de admissão, existe
                                um sonho: tornar-se médico, engenheiro, professor, jurista,
                                economista ou outro profissional capaz de contribuir para o
                                desenvolvimento do país.
                            </p>

                            <p>
                                Na Admissão MZ, queremos estar presentes nessa caminhada,
                                ajudando cada estudante a transformar dúvidas em
                                conhecimento, dificuldades em progresso e dedicação em
                                resultados.
                            </p>

                            <p class="commitment-signature">
                                Admissão MZ — porque o seu sonho merece uma
                                preparação à altura.
                            </p>

                        </div>

                        <div class="col-lg-4">

                            <div class="commitment-actions">

                                <router-link
                                    :to="{ name: 'Universities' }"
                                    class="btn-commitment primary"
                                >
                                    <i class="bi bi-building me-2"></i>
                                    Explorar universidades
                                </router-link>

                                <router-link
                                    :to="{ name: 'Contact' }"
                                    class="btn-commitment ghost"
                                >
                                    <i class="bi bi-envelope me-2"></i>
                                    Falar connosco
                                </router-link>

                            </div>

                        </div>

                    </div>

                </article>

            </div>
        </section>

    </div>
</template>

<style scoped>

/* ================================================================
   BASE
================================================================ */

.about-page {
    min-height: 60vh;
    background: #f8fafc;
    color: #173653;
}

.panel {
    background: #fff;
    border: 1px solid #e3edf3;
    border-radius: 18px;
    padding: 26px 28px;
    box-shadow: 0 14px 36px rgba(35, 77, 104, .07);
}


/* ================================================================
   HERO
================================================================ */

.about-hero {
    position: relative;
    overflow: hidden;
    padding: 30px 0 26px;
    color: #173653;
    background:
        radial-gradient(ellipse at 82% 100%, rgba(75, 177, 180, .16), transparent 33%),
        linear-gradient(120deg, #edf7fc 0%, #dfeff8 58%, #e8f5fa 100%);
}

.hero-decoration {
    position: absolute;
    border-radius: 50%;
    border: 1px solid rgba(255, 255, 255, .55);
    pointer-events: none;
}

.hero-decoration-one {
    width: 330px;
    height: 330px;
    top: -150px;
    left: -110px;
}

.hero-decoration-two {
    width: 270px;
    height: 270px;
    bottom: -130px;
    right: -80px;
}

.hero-icon {
    width: 46px;
    height: 46px;
    margin: 0 auto 10px;
    border-radius: 14px;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #2d607e;
    background: #fff;
    border: 1px solid #d2e4ed;
    font-size: 21px;
}

.hero-badge {
    display: inline-block;
    padding: 6px 13px;
    border-radius: 30px;
    background: rgba(255, 255, 255, .78);
    border: 1px solid #d2e4ed;
    color: #2d607e;
    font-size: .7rem;
    font-weight: 800;
    letter-spacing: 2px;
    margin-bottom: 10px;
}

.hero-title {
    font-size: clamp(1.7rem, 3.2vw, 2.45rem);
    font-weight: 800;
    color: #142f4c;
    margin-bottom: 8px;
    line-height: 1.13;
}

.hero-title span {
    display: block;
    color: #5d7482;
    font-weight: 700;
}

.hero-description {
    max-width: 640px;
    margin: 0 auto;
    color: #5d7482;
    font-size: .95rem;
    line-height: 1.6;
}


/* ================================================================
   CONTEÚDO
================================================================ */

.about-content {
    padding: 34px 0 54px;
}

.panel-eyebrow {
    display: inline-block;
    color: #2d8f9c;
    font-size: .68rem;
    font-weight: 800;
    letter-spacing: 1.8px;
    margin-bottom: 8px;
}

.panel-eyebrow.light {
    color: #7fd7d2;
}

.panel h2 {
    font-size: 1.32rem;
    font-weight: 800;
    color: #142f4c;
    margin-bottom: 12px;
}

.panel p {
    color: #526b7a;
    font-size: .92rem;
    line-height: 1.68;
    margin-bottom: 12px;
}

.panel p:last-child {
    margin-bottom: 0;
}

.story-panel {
    border-top: 4px solid #4bb1b4;
}

.story-highlight {
    margin-top: 18px;
    padding: 14px 16px;
    border-radius: 12px;
    background: #eff8f8;
    border-left: 3px solid #4bb1b4;
    color: #1f5b5e !important;
    font-weight: 700;
}

.toolset-panel {
    border-top: 4px solid #6cb3d2;
    background:
        radial-gradient(ellipse at 100% 0%, rgba(75, 177, 180, .10), transparent 45%),
        #fff;
}

.toolset-list {
    list-style: none;
    padding: 0;
    margin: 18px 0 0;
    display: grid;
    gap: 12px;
}

.toolset-list li {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 11px 13px;
    border-radius: 12px;
    background: #f7fbfd;
    border: 1px solid #e6f0f5;
    color: #33566b;
    font-size: .88rem;
    font-weight: 600;
}

.toolset-icon {
    width: 34px;
    height: 34px;
    flex: 0 0 34px;
    border-radius: 10px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: #e6f4f4;
    color: #2d8f9c;
    font-size: .98rem;
}


/* ================================================================
   MISSÃO E VISÃO
================================================================ */

.purpose-panel {
    position: relative;
    padding-top: 30px;
    overflow: hidden;
}

.purpose-panel::after {
    content: "";
    position: absolute;
    width: 170px;
    height: 170px;
    right: -60px;
    top: -70px;
    border-radius: 50%;
    background: rgba(75, 177, 180, .08);
}

.mission-panel {
    border-top: 4px solid #4bb1b4;
}

.vision-panel {
    border-top: 4px solid #6cb3d2;
}

.purpose-icon {
    width: 46px;
    height: 46px;
    border-radius: 14px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 1.15rem;
    margin-bottom: 12px;
}

.purpose-icon.mission {
    background: #e6f4f4;
    color: #2d8f9c;
}

.purpose-icon.vision {
    background: #e8f2fa;
    color: #3079a6;
}


/* ================================================================
   VALORES
================================================================ */

.values-header {
    margin: 46px 0 24px;
}

.values-header h2 {
    font-size: 1.45rem;
    font-weight: 800;
    color: #142f4c;
    margin: 0;
}

.value-card {
    background: #fff;
    border: 1px solid #e3edf3;
    border-radius: 16px;
    padding: 22px 22px 20px;
    box-shadow: 0 8px 24px rgba(35, 77, 104, .05);
    transition: transform .2s ease, box-shadow .2s ease, border-color .2s ease;
}

.value-card:hover {
    transform: translateY(-3px);
    border-color: #cfe4ee;
    box-shadow: 0 16px 34px rgba(35, 77, 104, .10);
}

.value-icon {
    width: 42px;
    height: 42px;
    border-radius: 12px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    margin-bottom: 12px;
    background: linear-gradient(135deg, #e6f4f4, #eaf5fb);
    color: #2d8f9c;
    font-size: 1.05rem;
}

.value-card h3 {
    font-size: 1rem;
    font-weight: 800;
    color: #173653;
    margin-bottom: 7px;
}

.value-card p {
    color: #5d7482;
    font-size: .87rem;
    line-height: 1.6;
    margin: 0;
}


/* ================================================================
   COMPROMISSO
================================================================ */

.commitment-panel {
    margin-top: 44px;
    padding: 32px 34px;
    border-radius: 20px;
    color: #eaf6f8;
    background:
        radial-gradient(ellipse at 88% 10%, rgba(75, 177, 180, .35), transparent 52%),
        linear-gradient(120deg, #123046 0%, #1c4a5f 58%, #225c6b 100%);
    box-shadow: 0 20px 44px rgba(18, 48, 70, .22);
}

.commitment-panel h2 {
    color: #fff;
    font-size: 1.4rem;
    font-weight: 800;
    margin-bottom: 12px;
}

.commitment-panel p {
    color: rgba(234, 246, 248, .86);
    font-size: .92rem;
    line-height: 1.7;
    margin-bottom: 11px;
}

.commitment-signature {
    margin-top: 14px;
    font-weight: 700;
    color: #9fe3dd !important;
}

.commitment-actions {
    display: grid;
    gap: 12px;
}

.btn-commitment {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 2px;
    padding: 12px 18px;
    border-radius: 12px;
    font-size: .88rem;
    font-weight: 700;
    text-decoration: none;
    transition: transform .18s ease, background .18s ease, color .18s ease;
}

.btn-commitment:hover {
    transform: translateY(-2px);
}

.btn-commitment.primary {
    background: #4bb1b4;
    color: #06232c;
}

.btn-commitment.primary:hover {
    background: #62c6c5;
    color: #06232c;
}

.btn-commitment.ghost {
    background: rgba(255, 255, 255, .08);
    color: #eaf6f8;
    border: 1px solid rgba(255, 255, 255, .28);
}

.btn-commitment.ghost:hover {
    background: rgba(255, 255, 255, .16);
    color: #fff;
}


/* ================================================================
   RESPONSIVO
================================================================ */

@media (max-width: 767px) {

    .panel {
        padding: 22px 20px;
    }

    .commitment-panel {
        padding: 26px 22px;
    }

}

</style>
