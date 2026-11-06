<script setup>
import { computed } from "vue";

const props = defineProps({
    data: {
        type: Object,
        required: true
    },
    template: {
        type: String,
        default: "moderno"
    }
});

const d = computed(() => ({
    photo: props.data?.photo || "",
    full_name: props.data?.full_name || "O seu nome",
    job_title: props.data?.job_title || "",
    email: props.data?.email || "",
    phone: props.data?.phone || "",
    location: props.data?.location || "",
    linkedin: props.data?.linkedin || "",
    website: props.data?.website || "",
    summary: props.data?.summary || "",
    experiences: Array.isArray(props.data?.experiences) ? props.data.experiences : [],
    education: Array.isArray(props.data?.education) ? props.data.education : [],
    skills: Array.isArray(props.data?.skills) ? props.data.skills : [],
    languages: Array.isArray(props.data?.languages) ? props.data.languages : [],
    certifications: Array.isArray(props.data?.certifications) ? props.data.certifications : []
}));

const initials = computed(() => d.value.full_name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "CV");

const contacts = computed(() => [
    d.value.phone,
    d.value.email,
    d.value.location,
    d.value.linkedin,
    d.value.website
].filter(Boolean));

const hasContent = computed(() => Boolean(
    d.value.summary ||
    d.value.experiences.length ||
    d.value.education.length ||
    d.value.skills.length ||
    d.value.languages.length ||
    d.value.certifications.length
));
</script>

<template>
    <div class="cv-sheet" :class="`tpl-${template}`">
        <!-- ================= MODERNO ================= -->
        <template v-if="template === 'moderno'">
            <aside class="side">
                <div class="avatar" :class="{ 'has-photo': d.photo }">
                    <img v-if="d.photo" :src="d.photo" alt="Fotografia de perfil">
                    <template v-else>{{ initials }}</template>
                </div>
                <h1>{{ d.full_name }}</h1>
                <p class="role">{{ d.job_title }}</p>

                <div class="side-section" v-if="contacts.length">
                    <h3>Contacto</h3>
                    <p v-for="contact in contacts" :key="contact">{{ contact }}</p>
                </div>

                <div class="side-section" v-if="d.skills.length">
                    <h3>Competências</h3>
                    <span v-for="skill in d.skills" :key="skill" class="tag">{{ skill }}</span>
                </div>

                <div class="side-section" v-if="d.languages.length">
                    <h3>Línguas</h3>
                    <p v-for="language in d.languages" :key="language.name">
                        <strong>{{ language.name }}</strong>
                        <span v-if="language.level"> — {{ language.level }}</span>
                    </p>
                </div>
            </aside>

            <main class="main">
                <section v-if="d.summary">
                    <h2>Perfil profissional</h2>
                    <p class="paragraph">{{ d.summary }}</p>
                </section>

                <section v-if="d.experiences.length">
                    <h2>Experiência profissional</h2>
                    <div v-for="(item, index) in d.experiences" :key="index" class="entry">
                        <div class="entry-head">
                            <div>
                                <h4>{{ item.role }}</h4>
                                <p class="company">{{ item.company }}<template v-if="item.location"> · {{ item.location }}</template></p>
                            </div>
                            <span class="dates">{{ item.start }}<template v-if="item.start && item.end"> — </template>{{ item.end }}</span>
                        </div>
                        <p v-if="item.description" class="paragraph">{{ item.description }}</p>
                    </div>
                </section>

                <section v-if="d.education.length">
                    <h2>Formação académica</h2>
                    <div v-for="(item, index) in d.education" :key="index" class="entry">
                        <div class="entry-head">
                            <div>
                                <h4>{{ item.degree }}</h4>
                                <p class="company">{{ item.institution }}<template v-if="item.location"> · {{ item.location }}</template></p>
                            </div>
                            <span class="dates">{{ item.start }}<template v-if="item.start && item.end"> — </template>{{ item.end }}</span>
                        </div>
                    </div>
                </section>

                <section v-if="d.certifications.length">
                    <h2>Certificações</h2>
                    <ul class="simple-list">
                        <li v-for="item in d.certifications" :key="item">{{ item }}</li>
                    </ul>
                </section>

                <p v-if="!hasContent" class="empty-cv">Preencha os campos ao lado para ver o seu currículo aqui.</p>
            </main>
        </template>

        <!-- ================= CLÁSSICO ================= -->
        <template v-else-if="template === 'classico'">
            <header class="classic-head">
                <img v-if="d.photo" :src="d.photo" class="portrait classic-portrait" alt="Fotografia de perfil">
                <h1>{{ d.full_name }}</h1>
                <p class="role">{{ d.job_title }}</p>
                <div class="contact-line">
                    <span v-for="contact in contacts" :key="contact">{{ contact }}</span>
                </div>
            </header>

            <div class="classic-body">
                <section v-if="d.summary">
                    <h2>Resumo</h2>
                    <p class="paragraph">{{ d.summary }}</p>
                </section>

                <section v-if="d.experiences.length">
                    <h2>Experiência Profissional</h2>
                    <div v-for="(item, index) in d.experiences" :key="index" class="entry">
                        <div class="entry-head">
                            <div>
                                <h4>{{ item.role }}</h4>
                                <p class="company">{{ item.company }}<template v-if="item.location">, {{ item.location }}</template></p>
                            </div>
                            <span class="dates">{{ item.start }}<template v-if="item.start && item.end"> – </template>{{ item.end }}</span>
                        </div>
                        <p v-if="item.description" class="paragraph">{{ item.description }}</p>
                    </div>
                </section>

                <section v-if="d.education.length">
                    <h2>Formação</h2>
                    <div v-for="(item, index) in d.education" :key="index" class="entry">
                        <div class="entry-head">
                            <div>
                                <h4>{{ item.degree }}</h4>
                                <p class="company">{{ item.institution }}<template v-if="item.location">, {{ item.location }}</template></p>
                            </div>
                            <span class="dates">{{ item.start }}<template v-if="item.start && item.end"> – </template>{{ item.end }}</span>
                        </div>
                    </div>
                </section>

                <div class="classic-columns">
                    <section v-if="d.skills.length">
                        <h2>Competências</h2>
                        <p class="inline-list">{{ d.skills.join(" · ") }}</p>
                    </section>
                    <section v-if="d.languages.length">
                        <h2>Línguas</h2>
                        <p v-for="language in d.languages" :key="language.name" class="inline-list">
                            {{ language.name }}<template v-if="language.level"> — {{ language.level }}</template>
                        </p>
                    </section>
                </div>

                <section v-if="d.certifications.length">
                    <h2>Certificações</h2>
                    <p v-for="item in d.certifications" :key="item" class="inline-list">• {{ item }}</p>
                </section>

                <p v-if="!hasContent" class="empty-cv">Preencha os campos ao lado para ver o seu currículo aqui.</p>
            </div>
        </template>

        <!-- ================= EXECUTIVO ================= -->
        <template v-else-if="template === 'executivo'">
            <header class="exec-head">
                <div>
                    <img v-if="d.photo" :src="d.photo" class="portrait exec-portrait" alt="Fotografia de perfil">
                    <h1>{{ d.full_name }}</h1>
                    <p class="role">{{ d.job_title }}</p>
                </div>
                <div class="exec-contact">
                    <span v-for="contact in contacts" :key="contact">{{ contact }}</span>
                </div>
            </header>

            <div class="exec-body">
                <section v-if="d.summary" class="exec-summary">
                    <h2>Sumário executivo</h2>
                    <p class="paragraph">{{ d.summary }}</p>
                </section>

                <div class="exec-grid">
                    <div class="exec-main">
                        <section v-if="d.experiences.length">
                            <h2>Experiência</h2>
                            <div v-for="(item, index) in d.experiences" :key="index" class="entry">
                                <div class="entry-head">
                                    <div>
                                        <h4>{{ item.role }}</h4>
                                        <p class="company">{{ item.company }}<template v-if="item.location"> · {{ item.location }}</template></p>
                                    </div>
                                    <span class="dates">{{ item.start }}<template v-if="item.start && item.end"> — </template>{{ item.end }}</span>
                                </div>
                                <p v-if="item.description" class="paragraph">{{ item.description }}</p>
                            </div>
                        </section>

                        <section v-if="d.certifications.length">
                            <h2>Certificações</h2>
                            <ul class="simple-list">
                                <li v-for="item in d.certifications" :key="item">{{ item }}</li>
                            </ul>
                        </section>
                    </div>

                    <aside class="exec-side">
                        <section v-if="d.education.length">
                            <h2>Formação</h2>
                            <div v-for="(item, index) in d.education" :key="index" class="compact-entry">
                                <h4>{{ item.degree }}</h4>
                                <p>{{ item.institution }}</p>
                                <span class="dates">{{ item.start }}<template v-if="item.start && item.end"> — </template>{{ item.end }}</span>
                            </div>
                        </section>

                        <section v-if="d.skills.length">
                            <h2>Competências</h2>
                            <ul class="square-list">
                                <li v-for="skill in d.skills" :key="skill">{{ skill }}</li>
                            </ul>
                        </section>

                        <section v-if="d.languages.length">
                            <h2>Línguas</h2>
                            <p v-for="language in d.languages" :key="language.name" class="compact-line">
                                {{ language.name }}<template v-if="language.level"> · {{ language.level }}</template>
                            </p>
                        </section>
                    </aside>
                </div>

                <p v-if="!hasContent" class="empty-cv">Preencha os campos ao lado para ver o seu currículo aqui.</p>
            </div>
        </template>

        <!-- ================= CRIATIVO ================= -->
        <template v-else-if="template === 'criativo'">
            <header class="creative-head">
                <div class="creative-avatar" :class="{ 'has-photo': d.photo }">
                    <img v-if="d.photo" :src="d.photo" alt="Fotografia de perfil">
                    <template v-else>{{ initials }}</template>
                </div>
                <div>
                    <h1>{{ d.full_name }}</h1>
                    <p class="role">{{ d.job_title }}</p>
                    <div class="creative-contact">
                        <span v-for="contact in contacts" :key="contact">{{ contact }}</span>
                    </div>
                </div>
            </header>

            <div class="creative-body">
                <main>
                    <section v-if="d.summary">
                        <h2><span>01</span> Sobre mim</h2>
                        <p class="paragraph">{{ d.summary }}</p>
                    </section>

                    <section v-if="d.experiences.length">
                        <h2><span>02</span> Experiência</h2>
                        <div v-for="(item, index) in d.experiences" :key="index" class="creative-entry">
                            <div class="dot"></div>
                            <div>
                                <h4>{{ item.role }}</h4>
                                <p class="company">{{ item.company }}<template v-if="item.location"> · {{ item.location }}</template></p>
                                <span class="dates">{{ item.start }}<template v-if="item.start && item.end"> — </template>{{ item.end }}</span>
                                <p v-if="item.description" class="paragraph">{{ item.description }}</p>
                            </div>
                        </div>
                    </section>

                    <section v-if="d.education.length">
                        <h2><span>03</span> Formação</h2>
                        <div v-for="(item, index) in d.education" :key="index" class="creative-entry">
                            <div class="dot"></div>
                            <div>
                                <h4>{{ item.degree }}</h4>
                                <p class="company">{{ item.institution }}</p>
                                <span class="dates">{{ item.start }}<template v-if="item.start && item.end"> — </template>{{ item.end }}</span>
                            </div>
                        </div>
                    </section>
                </main>

                <aside>
                    <section v-if="d.skills.length">
                        <h2>Competências</h2>
                        <div class="pill-group">
                            <span v-for="skill in d.skills" :key="skill" class="pill">{{ skill }}</span>
                        </div>
                    </section>

                    <section v-if="d.languages.length">
                        <h2>Línguas</h2>
                        <div v-for="language in d.languages" :key="language.name" class="language-row">
                            <strong>{{ language.name }}</strong>
                            <span>{{ language.level }}</span>
                        </div>
                    </section>

                    <section v-if="d.certifications.length">
                        <h2>Certificações</h2>
                        <p v-for="item in d.certifications" :key="item" class="creative-cert">✦ {{ item }}</p>
                    </section>
                </aside>
            </div>
        </template>

        <!-- ================= MINIMAL ================= -->
        <template v-else-if="template === 'minimal'">
            <header class="minimal-head">
                <img v-if="d.photo" :src="d.photo" class="portrait minimal-portrait" alt="Fotografia de perfil">
                <h1>{{ d.full_name }}</h1>
                <p class="role">{{ d.job_title }}</p>
                <div class="minimal-contact">
                    <span v-for="contact in contacts" :key="contact">{{ contact }}</span>
                </div>
            </header>

            <div class="minimal-body">
                <section v-if="d.summary" class="minimal-section">
                    <h2>Perfil</h2>
                    <p class="paragraph">{{ d.summary }}</p>
                </section>

                <section v-if="d.experiences.length" class="minimal-section">
                    <h2>Experiência</h2>
                    <div v-for="(item, index) in d.experiences" :key="index" class="minimal-entry">
                        <div class="minimal-dates">{{ item.start }}<template v-if="item.start && item.end"> — </template>{{ item.end }}</div>
                        <div>
                            <h4>{{ item.role }}</h4>
                            <p class="company">{{ item.company }}<template v-if="item.location">, {{ item.location }}</template></p>
                            <p v-if="item.description" class="paragraph">{{ item.description }}</p>
                        </div>
                    </div>
                </section>

                <section v-if="d.education.length" class="minimal-section">
                    <h2>Formação</h2>
                    <div v-for="(item, index) in d.education" :key="index" class="minimal-entry">
                        <div class="minimal-dates">{{ item.start }}<template v-if="item.start && item.end"> — </template>{{ item.end }}</div>
                        <div>
                            <h4>{{ item.degree }}</h4>
                            <p class="company">{{ item.institution }}<template v-if="item.location">, {{ item.location }}</template></p>
                        </div>
                    </div>
                </section>

                <div class="minimal-columns">
                    <section v-if="d.skills.length" class="minimal-section">
                        <h2>Competências</h2>
                        <p class="inline-list">{{ d.skills.join(", ") }}</p>
                    </section>
                    <section v-if="d.languages.length" class="minimal-section">
                        <h2>Línguas</h2>
                        <p v-for="language in d.languages" :key="language.name" class="inline-list">
                            {{ language.name }}<template v-if="language.level"> — {{ language.level }}</template>
                        </p>
                    </section>
                </div>

                <section v-if="d.certifications.length" class="minimal-section">
                    <h2>Certificações</h2>
                    <p v-for="item in d.certifications" :key="item" class="inline-list">{{ item }}</p>
                </section>

                <p v-if="!hasContent" class="empty-cv">Preencha os campos ao lado para ver o seu currículo aqui.</p>
            </div>
        </template>

        <!-- ================= ELEGANTE ================= -->
        <template v-else>
            <header class="elegant-head">
                <div class="monogram" :class="{ 'has-photo': d.photo }">
                    <img v-if="d.photo" :src="d.photo" alt="Fotografia de perfil">
                    <template v-else>{{ initials }}</template>
                </div>
                <h1>{{ d.full_name }}</h1>
                <p class="role">{{ d.job_title }}</p>
                <div class="elegant-contact">
                    <span v-for="contact in contacts" :key="contact">{{ contact }}</span>
                </div>
            </header>

            <div class="elegant-body">
                <section v-if="d.summary">
                    <h2>Perfil</h2>
                    <p class="paragraph">{{ d.summary }}</p>
                </section>

                <section v-if="d.experiences.length">
                    <h2>Experiência Profissional</h2>
                    <div v-for="(item, index) in d.experiences" :key="index" class="entry">
                        <div class="entry-head">
                            <div>
                                <h4>{{ item.role }}</h4>
                                <p class="company">{{ item.company }}<template v-if="item.location"> · {{ item.location }}</template></p>
                            </div>
                            <span class="dates">{{ item.start }}<template v-if="item.start && item.end"> — </template>{{ item.end }}</span>
                        </div>
                        <p v-if="item.description" class="paragraph">{{ item.description }}</p>
                    </div>
                </section>

                <section v-if="d.education.length">
                    <h2>Formação</h2>
                    <div v-for="(item, index) in d.education" :key="index" class="entry">
                        <div class="entry-head">
                            <div>
                                <h4>{{ item.degree }}</h4>
                                <p class="company">{{ item.institution }}<template v-if="item.location"> · {{ item.location }}</template></p>
                            </div>
                            <span class="dates">{{ item.start }}<template v-if="item.start && item.end"> — </template>{{ item.end }}</span>
                        </div>
                    </div>
                </section>

                <div class="elegant-columns">
                    <section v-if="d.skills.length">
                        <h2>Competências</h2>
                        <p class="inline-list">{{ d.skills.join(" · ") }}</p>
                    </section>
                    <section v-if="d.languages.length">
                        <h2>Línguas</h2>
                        <p v-for="language in d.languages" :key="language.name" class="inline-list">
                            {{ language.name }}<template v-if="language.level"> — {{ language.level }}</template>
                        </p>
                    </section>
                </div>

                <section v-if="d.certifications.length">
                    <h2>Certificações</h2>
                    <p v-for="item in d.certifications" :key="item" class="inline-list">{{ item }}</p>
                </section>

                <p v-if="!hasContent" class="empty-cv">Preencha os campos ao lado para ver o seu currículo aqui.</p>
            </div>
        </template>
    </div>
</template>

<style scoped>
.cv-sheet {
    position: relative;
    width: 210mm;
    min-height: 297mm;
    overflow: hidden;
    color: #26323d;
    background: #fff;
    font-family: "Segoe UI", Arial, sans-serif;
    font-size: 10pt;
    line-height: 1.5;
    box-shadow: 0 12px 40px rgba(15, 35, 52, 0.16);
    print-color-adjust: exact;
    -webkit-print-color-adjust: exact;
}

h1, h2, h3, h4, p {
    margin-top: 0;
}

.role {
    margin-bottom: 0;
    font-size: 10.5pt;
    letter-spacing: 0.4px;
}

.paragraph {
    margin: 0;
    white-space: pre-line;
    color: #4a5a68;
}

.dates {
    flex: 0 0 auto;
    color: #7b8a97;
    font-size: 8.5pt;
    white-space: nowrap;
}

.company {
    margin: 0 0 4px;
    color: #5d7180;
    font-size: 9pt;
}

.entry {
    margin-bottom: 13px;
}

.entry:last-child {
    margin-bottom: 0;
}

.entry-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 4px;
}

.entry-head h4 {
    margin-bottom: 0;
    font-size: 10pt;
    font-weight: 750;
}

.simple-list {
    margin: 0;
    padding-left: 16px;
    color: #4a5a68;
}

.simple-list li {
    margin-bottom: 3px;
}

.inline-list {
    margin: 0 0 3px;
    color: #4a5a68;
}

.empty-cv {
    margin-top: 30px;
    padding: 18px;
    border: 1px dashed #d3dde5;
    border-radius: 8px;
    color: #8a9aa8;
    font-size: 9pt;
    text-align: center;
}

.portrait { display: block; object-fit: cover; border-radius: 50%; }
.avatar.has-photo,
.creative-avatar.has-photo,
.monogram.has-photo { overflow: hidden; padding: 0; border-width: 2px; background: #fff; }
.avatar img,
.creative-avatar img,
.monogram img { width: 100%; height: 100%; object-fit: cover; }
.classic-portrait { width: 26mm; height: 26mm; margin: 0 auto 4mm; border: 2px solid #d8d0c4; }
.exec-portrait { width: 22mm; height: 22mm; margin-bottom: 3mm; border: 2px solid rgba(255, 255, 255, 0.55); }
.minimal-portrait { width: 22mm; height: 22mm; margin-bottom: 5mm; }
.tpl-elegante .monogram.has-photo { border: 1px solid #b08d57; }

/* ================= MODERNO ================= */
.tpl-moderno {
    display: grid;
    grid-template-columns: 68mm 1fr;
    font-family: "Segoe UI", Arial, sans-serif;
}

.tpl-moderno .side {
    padding: 18mm 8mm;
    color: #e8f1f6;
    background: linear-gradient(175deg, #1e4d68, #173653 70%);
}

.tpl-moderno .avatar {
    display: grid;
    width: 27mm;
    height: 27mm;
    margin-bottom: 7mm;
    place-items: center;
    border: 2px solid rgba(255, 255, 255, 0.55);
    border-radius: 50%;
    color: #fff;
    background: rgba(255, 255, 255, 0.13);
    font-size: 22pt;
    font-weight: 700;
    letter-spacing: 1px;
}

.tpl-moderno h1 {
    margin-bottom: 2mm;
    color: #fff;
    font-size: 20pt;
    font-weight: 800;
    line-height: 1.1;
}

.tpl-moderno .role {
    margin-bottom: 8mm;
    color: #9fd8d1;
    font-size: 9pt;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 1.2px;
}

.tpl-moderno .side-section {
    margin-bottom: 7mm;
}

.tpl-moderno .side-section h3 {
    margin-bottom: 2.5mm;
    padding-bottom: 1.5mm;
    border-bottom: 1px solid rgba(255, 255, 255, 0.22);
    color: #8fd8cf;
    font-size: 8pt;
    font-weight: 800;
    letter-spacing: 1.4px;
    text-transform: uppercase;
}

.tpl-moderno .side-section p {
    margin-bottom: 2mm;
    color: #d5e5ee;
    font-size: 8.5pt;
    line-height: 1.45;
    overflow-wrap: anywhere;
}

.tpl-moderno .tag {
    display: inline-block;
    margin: 0 1.5mm 1.5mm 0;
    padding: 1.2mm 2.4mm;
    border-radius: 10px;
    color: #e8f1f6;
    background: rgba(255, 255, 255, 0.12);
    font-size: 7.5pt;
}

.tpl-moderno .main {
    padding: 16mm 11mm;
}

.tpl-moderno .main section {
    margin-bottom: 8mm;
}

.tpl-moderno .main h2 {
    margin-bottom: 4mm;
    padding-bottom: 1.5mm;
    border-bottom: 2px solid #2d607e;
    color: #1e4d68;
    font-size: 9.5pt;
    font-weight: 800;
    letter-spacing: 1.3px;
    text-transform: uppercase;
}

/* ================= CLÁSSICO ================= */
.tpl-classico {
    padding: 18mm 17mm;
    font-family: Georgia, "Times New Roman", serif;
}

.tpl-classico .classic-head {
    padding-bottom: 6mm;
    border-bottom: 3px double #2a2a2a;
    text-align: center;
}

.tpl-classico h1 {
    margin-bottom: 2mm;
    font-size: 24pt;
    font-weight: 400;
    letter-spacing: 1px;
}

.tpl-classico .role {
    margin-bottom: 3mm;
    color: #4d4d4d;
    font-size: 10pt;
    font-style: italic;
    letter-spacing: 1px;
}

.tpl-classico .contact-line {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 1mm 4mm;
    color: #555;
    font-size: 8.5pt;
}

.tpl-classico .contact-line span + span::before {
    content: "•";
    margin-right: 4mm;
    color: #999;
}

.tpl-classico .classic-body section {
    margin-top: 7mm;
}

.tpl-classico h2 {
    margin-bottom: 3mm;
    padding-bottom: 1mm;
    border-bottom: 1px solid #b9b1a5;
    color: #2a2a2a;
    font-size: 9.5pt;
    font-weight: 700;
    letter-spacing: 1.8px;
    text-transform: uppercase;
}

.tpl-classico h4 {
    font-size: 10.5pt;
    font-weight: 700;
}

.tpl-classico .classic-columns {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8mm;
}

/* ================= EXECUTIVO ================= */
.tpl-executivo {
    padding: 0 0 16mm;
}

.tpl-executivo .exec-head {
    display: flex;
    justify-content: space-between;
    gap: 10mm;
    padding: 14mm 15mm;
    color: #fff;
    background: linear-gradient(110deg, #101f2d, #1f4358);
}

.tpl-executivo h1 {
    margin-bottom: 2mm;
    color: #fff;
    font-size: 23pt;
    font-weight: 800;
    letter-spacing: -0.5px;
}

.tpl-executivo .role {
    color: #c9dde8;
    font-size: 9.5pt;
    text-transform: uppercase;
    letter-spacing: 1.6px;
}

.tpl-executivo .exec-contact {
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: flex-end;
    gap: 1mm;
    color: #c9dde8;
    font-size: 8pt;
    text-align: right;
}

.tpl-executivo .exec-body {
    padding: 9mm 15mm 0;
}

.tpl-executivo .exec-summary {
    margin-bottom: 7mm;
    padding-bottom: 6mm;
    border-bottom: 1px solid #dde5eb;
}

.tpl-executivo .exec-grid {
    display: grid;
    grid-template-columns: 1.6fr 1fr;
    gap: 10mm;
}

.tpl-executivo h2 {
    margin-bottom: 3.5mm;
    color: #1f4358;
    font-size: 9pt;
    font-weight: 800;
    letter-spacing: 1.4px;
    text-transform: uppercase;
}

.tpl-executivo section {
    margin-bottom: 7mm;
}

.tpl-executivo .exec-side {
    padding-left: 7mm;
    border-left: 1px solid #dde5eb;
}

.tpl-executivo .compact-entry {
    margin-bottom: 4mm;
}

.tpl-executivo .compact-entry h4 {
    margin-bottom: 0;
    font-size: 9.5pt;
}

.tpl-executivo .compact-entry p,
.tpl-executivo .compact-line {
    margin-bottom: 1mm;
    color: #5d7180;
    font-size: 8.5pt;
}

.tpl-executivo .square-list {
    margin: 0;
    padding: 0;
    list-style: none;
}

.tpl-executivo .square-list li {
    position: relative;
    margin-bottom: 1.8mm;
    padding-left: 4mm;
    color: #4a5a68;
    font-size: 8.5pt;
}

.tpl-executivo .square-list li::before {
    position: absolute;
    top: 1.6mm;
    left: 0;
    width: 1.5mm;
    height: 1.5mm;
    background: #319c8e;
    content: "";
}

/* ================= CRIATIVO ================= */
.tpl-criativo {
    font-family: "Segoe UI", Arial, sans-serif;
}

.tpl-criativo .creative-head {
    display: flex;
    align-items: center;
    gap: 9mm;
    padding: 14mm 15mm;
    color: #fff;
    background:
        radial-gradient(circle at 88% 15%, rgba(255, 255, 255, 0.22), transparent 42%),
        linear-gradient(120deg, #df6355, #c84f63 45%, #319c8e);
}

.tpl-criativo .creative-avatar {
    display: grid;
    width: 29mm;
    height: 29mm;
    flex: 0 0 auto;
    place-items: center;
    border: 2px solid rgba(255, 255, 255, 0.7);
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.16);
    font-size: 23pt;
    font-weight: 800;
}

.tpl-criativo h1 {
    margin-bottom: 1.5mm;
    color: #fff;
    font-size: 24pt;
    font-weight: 800;
    letter-spacing: -0.6px;
}

.tpl-criativo .role {
    color: #ffe9e4;
    font-size: 9.5pt;
    letter-spacing: 1.5px;
    text-transform: uppercase;
}

.tpl-criativo .creative-contact {
    display: flex;
    flex-wrap: wrap;
    gap: 1.5mm 2mm;
    margin-top: 3.5mm;
}

.tpl-criativo .creative-contact span {
    padding: 1mm 2.6mm;
    border-radius: 10px;
    background: rgba(255, 255, 255, 0.18);
    font-size: 7.5pt;
}

.tpl-criativo .creative-body {
    display: grid;
    grid-template-columns: 1.55fr 1fr;
    gap: 10mm;
    padding: 11mm 15mm;
}

.tpl-criativo h2 {
    display: flex;
    align-items: center;
    gap: 2.5mm;
    margin-bottom: 4mm;
    color: #c84f63;
    font-size: 9.5pt;
    font-weight: 800;
    letter-spacing: 1.2px;
    text-transform: uppercase;
}

.tpl-criativo h2 span {
    display: inline-grid;
    width: 6mm;
    height: 6mm;
    place-items: center;
    border-radius: 50%;
    color: #fff;
    background: #319c8e;
    font-size: 6.5pt;
}

.tpl-criativo section {
    margin-bottom: 8mm;
}

.tpl-criativo .creative-entry {
    position: relative;
    display: flex;
    gap: 4mm;
    margin-bottom: 5mm;
    padding-left: 1mm;
}

.tpl-criativo .dot {
    width: 2.4mm;
    height: 2.4mm;
    flex: 0 0 auto;
    margin-top: 1.6mm;
    border: 1.5px solid #c84f63;
    border-radius: 50%;
    background: #fff;
}

.tpl-criativo .creative-entry h4 {
    margin-bottom: 0;
    font-size: 10pt;
}

.tpl-criativo .creative-entry .dates {
    display: block;
    margin: 0.5mm 0 1.5mm;
}

.tpl-criativo .creative-body aside {
    padding-left: 7mm;
    border-left: 1px solid #f0d9d5;
}

.tpl-criativo .pill-group {
    display: flex;
    flex-wrap: wrap;
    gap: 1.5mm;
}

.tpl-criativo .pill {
    padding: 1.2mm 2.6mm;
    border-radius: 999px;
    color: #a83c50;
    background: #fdeceb;
    font-size: 7.5pt;
    font-weight: 600;
}

.tpl-criativo .language-row {
    display: flex;
    justify-content: space-between;
    gap: 2mm;
    margin-bottom: 2mm;
    font-size: 8.5pt;
}

.tpl-criativo .language-row span {
    color: #7b8a97;
}

.tpl-criativo .creative-cert {
    margin-bottom: 1.5mm;
    color: #4a5a68;
    font-size: 8.5pt;
}

/* ================= MINIMAL ================= */
.tpl-minimal {
    padding: 20mm 18mm;
    color: #20282e;
}

.tpl-minimal .minimal-head {
    margin-bottom: 12mm;
}

.tpl-minimal h1 {
    margin-bottom: 2mm;
    font-size: 28pt;
    font-weight: 300;
    letter-spacing: 2px;
    text-transform: uppercase;
}

.tpl-minimal .role {
    color: #6f7d88;
    font-size: 9pt;
    letter-spacing: 3px;
    text-transform: uppercase;
}

.tpl-minimal .minimal-contact {
    display: flex;
    flex-wrap: wrap;
    gap: 1mm 4mm;
    margin-top: 5mm;
    padding-top: 4mm;
    border-top: 1px solid #20282e;
    color: #4a5a68;
    font-size: 8pt;
}

.tpl-minimal .minimal-section {
    margin-bottom: 9mm;
}

.tpl-minimal h2 {
    margin-bottom: 4mm;
    color: #20282e;
    font-size: 8pt;
    font-weight: 800;
    letter-spacing: 3px;
    text-transform: uppercase;
}

.tpl-minimal .minimal-entry {
    display: grid;
    grid-template-columns: 32mm 1fr;
    gap: 5mm;
    margin-bottom: 7mm;
}

.tpl-minimal .minimal-dates {
    color: #8b979f;
    font-size: 8pt;
    letter-spacing: 0.8px;
}

.tpl-minimal .minimal-entry h4 {
    margin-bottom: 0;
    font-size: 10pt;
    font-weight: 650;
}

.tpl-minimal .minimal-columns {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8mm;
}

/* ================= ELEGANTE ================= */
.tpl-elegante {
    padding: 16mm 16mm 14mm;
    background: #fdfbf7;
    font-family: Georgia, "Times New Roman", serif;
}

.tpl-elegante .elegant-head {
    padding-bottom: 7mm;
    border-bottom: 1px solid #c8ab74;
    text-align: center;
}

.tpl-elegante .monogram {
    display: grid;
    width: 16mm;
    height: 16mm;
    margin: 0 auto 4mm;
    place-items: center;
    border: 1px solid #b08d57;
    border-radius: 50%;
    color: #8a6a37;
    font-size: 14pt;
    letter-spacing: 1px;
}

.tpl-elegante h1 {
    margin-bottom: 2mm;
    color: #2f2a23;
    font-size: 25pt;
    font-weight: 400;
    letter-spacing: 1.5px;
}

.tpl-elegante .role {
    color: #9a7c48;
    font-size: 9.5pt;
    letter-spacing: 3px;
    text-transform: uppercase;
}

.tpl-elegante .elegant-contact {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 1mm 3.5mm;
    margin-top: 4mm;
    color: #6f6558;
    font-size: 8pt;
}

.tpl-elegante .elegant-contact span + span::before {
    content: "·";
    margin-right: 3.5mm;
    color: #c8ab74;
}

.tpl-elegante section {
    margin-top: 7mm;
}

.tpl-elegante h2 {
    margin-bottom: 3mm;
    color: #8a6a37;
    font-size: 9pt;
    font-weight: 400;
    letter-spacing: 2.4px;
    text-transform: uppercase;
}

.tpl-elegante h2::after {
    display: block;
    width: 16mm;
    height: 1px;
    margin-top: 1.5mm;
    background: #c8ab74;
    content: "";
}

.tpl-elegante h4 {
    font-size: 10.5pt;
    font-weight: 700;
}

.tpl-elegante .elegant-columns {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8mm;
}

@media print {
    .cv-sheet {
        box-shadow: none;
    }
}
</style>
