<script setup>
import { nextTick, onMounted, ref } from "vue";
import api from "../../services/api.js";

/*
 * Chat do assistente Admissão MZ.
 *
 * O backend responde com base na base de dados do projecto
 * (universidades, faculdades, cursos, disciplinas, exames e
 * questões), por isso o mesmo componente serve a área pública,
 * a área do aluno e a administração — só muda o endpoint:
 *
 *   /assistant/chat          (visitante)
 *   /assistant/chat/client   (aluno autenticado)
 *   /assistant/chat/admin    (administração)
 */

const props = defineProps({
    endpoint: {
        type: String,
        default: "/assistant/chat"
    },

    intro: {
        type: String,
        default:
            "Olá! Sou o assistente do Admissão MZ. Pergunte-me sobre " +
            "universidades, faculdades, cursos, disciplinas, exames e " +
            "questões que existem na plataforma."
    },

    suggestions: {
        type: Array,
        default: () => [
            "Que universidades e cursos existem na base?",
            "Que exames de Matemática da UEM estão publicados?",
            "Quanto custa desbloquear um pacote de exames resolvidos?",
            "Que disciplinas têm mais exames disponíveis?"
        ]
    }
});

const messages = ref([{ role: "assistant", content: props.intro }]);
const input = ref("");
const sending = ref(false);
const error = ref("");
const body = ref(null);

const scrollDown = async () => {
    await nextTick();
    if (body.value) body.value.scrollTop = body.value.scrollHeight;
};

const history = () =>
    messages.value
        .slice(1)
        .slice(-10)
        .map((item) => ({ role: item.role, content: item.content }));

const send = async (text) => {
    const message = String(text ?? input.value).trim();

    if (!message || sending.value) return;

    error.value = "";
    messages.value.push({ role: "user", content: message });
    input.value = "";
    sending.value = true;

    await scrollDown();

    try {
        const response = await api.post(props.endpoint, {
            message,
            history: history()
        });

        messages.value.push({
            role: "assistant",
            content: response.data?.reply || "(sem resposta)"
        });
    } catch (err) {
        const code = err.response?.data?.code;

        if (code === "AI_NOT_CONFIGURED") {
            error.value =
                "A IA ainda não está configurada no servidor (falta a chave da API no .env).";
        } else if (code === "AI_PROVIDER_ERROR") {
            error.value =
                err.response?.data?.message ||
                "O fornecedor de IA não respondeu. Tente novamente.";
        } else {
            error.value =
                err.response?.data?.message || "Não foi possível obter a resposta.";
        }

        messages.value.push({
            role: "assistant",
            content: error.value
        });
    } finally {
        sending.value = false;
        await scrollDown();
    }
};

const onKeydown = (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        send();
    }
};

onMounted(scrollDown);
</script>

<template>
    <div class="ai-chat">
        <div ref="body" class="ai-body">
            <div
                v-for="(message, index) in messages"
                :key="index"
                class="ai-message"
                :class="message.role"
            >
                <span v-if="message.role === 'assistant'" class="ai-avatar">
                    <i class="bi bi-stars"></i>
                </span>
                <p>{{ message.content }}</p>
            </div>

            <div v-if="sending" class="ai-message assistant">
                <span class="ai-avatar"><i class="bi bi-stars"></i></span>
                <p class="ai-typing">a consultar a base de dados…</p>
            </div>
        </div>

        <div v-if="messages.length <= 1" class="ai-suggestions">
            <button
                v-for="suggestion in suggestions"
                :key="suggestion"
                type="button"
                @click="send(suggestion)"
            >
                {{ suggestion }}
            </button>
        </div>

        <div class="ai-input">
            <textarea
                v-model="input"
                rows="2"
                placeholder="Escreva a sua pergunta…"
                :disabled="sending"
                @keydown="onKeydown"
            ></textarea>

            <button type="button" :disabled="sending || !input.trim()" @click="send()">
                <span v-if="sending" class="spinner-border spinner-border-sm"></span>
                <i v-else class="bi bi-send"></i>
                <span class="d-none d-sm-inline ms-2">Enviar</span>
            </button>
        </div>
    </div>
</template>

<style scoped>
.ai-chat { display: flex; flex-direction: column; border: 1px solid #e3ebf2; border-radius: 16px; background: #fff; overflow: hidden; }

.ai-body { flex: 1; min-height: 300px; max-height: 52vh; overflow-y: auto; padding: 16px; display: grid; gap: 12px; }

.ai-message { display: flex; gap: 10px; align-items: flex-start; }
.ai-message p { margin: 0; padding: 10px 13px; border-radius: 12px; font-size: .87rem; line-height: 1.55; white-space: pre-wrap; }
.ai-message.assistant p { background: #f3f8fb; color: #1f3346; border-top-left-radius: 4px; }
.ai-message.user { justify-content: flex-end; }
.ai-message.user p { background: #173653; color: #fff; border-top-right-radius: 4px; max-width: 82%; }

.ai-avatar { flex: 0 0 28px; width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center; background: #e6faf5; color: #0f9d78; font-size: .8rem; }

.ai-typing { font-style: italic; color: #6b8296; }

.ai-suggestions { display: flex; flex-wrap: wrap; gap: 8px; padding: 0 16px 12px; }
.ai-suggestions button { padding: 6px 12px; border: 1px solid #cfdde7; border-radius: 999px; background: transparent; color: #2d607e; font-size: .75rem; font-weight: 600; }
.ai-suggestions button:hover { background: #f3f8fb; }

.ai-input { display: flex; gap: 10px; align-items: flex-end; padding: 12px 16px 16px; border-top: 1px solid #eef4f8; background: #fbfdff; }
.ai-input textarea { flex: 1; resize: none; border: 1px solid #cfdde7; border-radius: 10px; padding: 9px 12px; font-size: .87rem; font-family: inherit; }
.ai-input textarea:focus { outline: none; border-color: #1185b5; }
.ai-input button { padding: 9px 16px; border: 1px solid #1185b5; border-radius: 10px; background: #1185b5; color: #fff; font-weight: 700; font-size: .82rem; }
.ai-input button:disabled { opacity: .55; cursor: not-allowed; }
</style>
