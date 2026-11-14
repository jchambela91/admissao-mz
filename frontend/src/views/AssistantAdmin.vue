<script setup>
import { ref } from "vue";
import api from "../services/api.js";
import AiChat from "../components/ai/AiChat.vue";

/*
 * Assistente na área administrativa: vê rascunhos, estados
 * internos e gabaritos. O botão "ver contexto" mostra
 * exactamente os dados da base que seriam enviados à IA
 * (útil para perceber porque respondeu de uma certa forma,
 * e não gasta créditos).
 */

const context = ref("");
const contextFor = ref("");
const loadingContext = ref(false);
const contextError = ref("");

const loadContext = async () => {
    loadingContext.value = true;
    contextError.value = "";

    try {
        const response = await api.get("/assistant/context", {
            params: { message: contextFor.value }
        });

        context.value = response.data?.context || "";
    } catch (err) {
        contextError.value =
            err.response?.data?.message || "Não foi possível ler o contexto.";
    } finally {
        loadingContext.value = false;
    }
};
</script>

<template>
    <div class="assistant-admin">
        <header class="page-head">
            <h1>Assistente IA</h1>
            <p>
                Responde com base na base de dados do Admissão MZ — universidades,
                faculdades, cursos, disciplinas, exames e questões. Inclui rascunhos e
                gabaritos, por ser a área administrativa.
            </p>
        </header>

        <AiChat
            endpoint="/assistant/chat/admin"
            intro="Assistente em modo administração. Posso listar universidades, faculdades e cursos, indicar exames por estado (publicado ou rascunho), quantos têm gabarito e quais as questões registadas."
            :suggestions="[
                'Quantos exames estão publicados e quantos em revisão?',
                'Que universidades têm exames com gabarito?',
                'Quais disciplinas não têm exames carregados?',
                'Que planos de subscrição estão activos?'
            ]"
        />

        <section class="context-box">
            <div class="context-head">
                <div>
                    <h2>Contexto enviado à IA</h2>
                    <small>Diagnóstico: mostra os dados da base usados na resposta.</small>
                </div>

                <div class="context-actions">
                    <input
                        v-model="contextFor"
                        type="text"
                        placeholder="Pergunta (opcional)"
                    >
                    <button type="button" :disabled="loadingContext" @click="loadContext">
                        <span v-if="loadingContext" class="spinner-border spinner-border-sm me-2"></span>
                        Ver contexto
                    </button>
                </div>
            </div>

            <p v-if="contextError" class="text-danger small mb-2">{{ contextError }}</p>

            <pre v-if="context" class="context-pre">{{ context }}</pre>
            <p v-else class="text-muted small mb-0">
                Clique em "Ver contexto" para inspeccionar os dados que a IA recebe.
            </p>
        </section>
    </div>
</template>

<style scoped>
.assistant-admin { display: grid; gap: 16px; }

.page-head { padding: 20px 22px; border-radius: 14px; color: #fff; background: linear-gradient(120deg, #173653, #2d607e); }
.page-head h1 { margin: 0 0 6px; font-size: 1.4rem; font-weight: 800; }
.page-head p { margin: 0; font-size: .85rem; color: #d8e7f1; max-width: 780px; line-height: 1.6; }

.context-box { border: 1px solid #e3ebf2; border-radius: 14px; background: #fff; padding: 16px; }
.context-head { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 12px; align-items: flex-start; margin-bottom: 10px; }
.context-head h2 { margin: 0 0 3px; font-size: 1rem; font-weight: 800; color: #173653; }
.context-head small { color: #6b8296; }

.context-actions { display: flex; gap: 8px; flex-wrap: wrap; }
.context-actions input { padding: 7px 10px; border: 1px solid #cfdde7; border-radius: 8px; font-size: .8rem; min-width: 220px; }
.context-actions button { padding: 7px 12px; border: 1px solid #1185b5; border-radius: 8px; background: #1185b5; color: #fff; font-size: .78rem; font-weight: 700; }

.context-pre { max-height: 420px; overflow: auto; margin: 0; padding: 12px; border-radius: 10px; background: #0f2338; color: #d6e6f2; font-size: .72rem; line-height: 1.45; white-space: pre-wrap; }
</style>
