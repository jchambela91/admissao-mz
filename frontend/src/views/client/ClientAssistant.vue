<script setup>
import ClientHeader from "../../components/client/ClientHeader.vue";
import ClientSidebar from "../../components/client/ClientSidebar.vue";
import AiChat from "../../components/ai/AiChat.vue";
</script>

<template>
    <div class="assistant-page">
        <ClientHeader />

        <div class="layout">
            <ClientSidebar active="assistant" />

            <main class="content">
                <header class="page-head">
                    <span class="eyebrow">ASSISTENTE</span>
                    <h1>Pergunte sobre o Admissão MZ</h1>
                    <p>
                        As respostas vêm da base de dados da plataforma: universidades,
                        faculdades, cursos, disciplinas, exames e questões. Se um dado ainda
                        não estiver na base, o assistente diz isso em vez de inventar.
                    </p>
                </header>

                <AiChat
                    endpoint="/assistant/chat/client"
                    intro="Olá! Sou o assistente do Admissão MZ. Posso dizer-lhe que exames, disciplinas e cursos existem na plataforma, explicar as respostas das questões e esclarecer como funcionam as subscrições e desbloqueios."
                />
            </main>
        </div>
    </div>
</template>

<style scoped>
.assistant-page { min-height: 100vh; background: #f3f8fb; color: #1f2937; }
.layout { display: flex; align-items: flex-start; }
.content { flex: 1; min-width: 0; padding: 24px; display: grid; gap: 16px; }

.page-head { padding: 22px 24px; border-radius: 18px; color: #fff; background: linear-gradient(120deg, #173653, #2d607e); }
.eyebrow { font-size: .66rem; font-weight: 800; letter-spacing: 1.4px; color: #8fd8cf; }
.page-head h1 { margin: 6px 0; font-size: 1.45rem; font-weight: 800; }
.page-head p { margin: 0; max-width: 720px; font-size: .85rem; color: #d8e7f1; line-height: 1.6; }

@media (max-width: 860px) {
    .layout { flex-direction: column; }
    .content { width: 100%; }
}
</style>
