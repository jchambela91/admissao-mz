<script setup>
import { ref, nextTick, onMounted } from "vue";
import api from "../../services/api.js";

// =====================================================
// ESTADO DO CHAT
// =====================================================

const messages = ref([
    {
        role: "assistant",
        content:
            "Olá! Sou o seu assistente de estudos. " +
            "Posso ajudar com dúvidas sobre exames de " +
            "admissão, universidades, cursos e matérias. " +
            "Como posso ajudar?"
    }
]);

const input = ref("");
const sending = ref(false);
const error = ref("");
const configured = ref(null); // null = ainda não verificado

const chatBody = ref(null);

const suggestions = [
    "Como funciona o exame de admissão?",
    "Quais universidades existem em Moçambique?",
    "Dá-me dicas para preparar o exame",
    "Como crio uma conta na plataforma?"
];


// =====================================================
// SCROLL AUTOMÁTICO
// =====================================================

const scrollDown = async () => {
    await nextTick();

    if (chatBody.value) {
        chatBody.value.scrollTop =
            chatBody.value.scrollHeight;
    }
};


// =====================================================
// VERIFICAR CONFIGURAÇÃO DA IA
// =====================================================

const checkStatus = async () => {
    try {
        const response =
            await api.get("/assistant/status");

        configured.value =
            Boolean(response.data?.configured);
    } catch {
        // Se o endpoint falhar, deixamos a UI tentar
        // enviar e mostramos o erro no próprio chat.
        configured.value = null;
    }
};


// =====================================================
// ENVIAR MENSAGEM
// =====================================================

const send = async (presetText = null) => {

    const text = (
        presetText !== null
            ? presetText
            : input.value
    ).trim();

    if (!text || sending.value) {
        return;
    }

    error.value = "";

    messages.value.push({
        role: "user",
        content: text
    });

    input.value = "";
    sending.value = true;
    scrollDown();

    try {
        // Histórico completo para a IA manter o contexto
        // (o backend corta para as últimas 10).
        const history = messages.value
            .slice(0, -1)
            .map(item => ({
                role: item.role,
                content: item.content
            }));

        const response =
            await api.post("/assistant/chat", {
                message: text,
                history
            });

        messages.value.push({
            role: "assistant",
            content:
                response.data.reply ||
                "Não consegui gerar uma resposta."
        });

        configured.value = true;

    } catch (err) {
        console.error("Erro no assistente:", err);

        const code = err.response?.data?.code;

        if (code === "AI_NOT_CONFIGURED") {
            configured.value = false;
        }

        error.value =
            err.response?.data?.message ||
            "Não foi possível responder. Tente novamente.";
    } finally {
        sending.value = false;
        scrollDown();
    }

};


onMounted(checkStatus);
</script>

<template>
    <div class="assistant-page">

        <!-- ================================================= -->
        <!-- HERO                                              -->
        <!-- ================================================= -->

        <section class="assistant-hero">
            <div class="hero-decoration hero-decoration-one"></div>
            <div class="hero-decoration hero-decoration-two"></div>

            <div class="container position-relative">
                <div class="row justify-content-center text-center">
                    <div class="col-lg-8">

                        <div class="hero-icon">
                            <i class="bi bi-robot"></i>
                        </div>

                        <span class="hero-badge">
                            <i class="bi bi-stars me-2"></i>
                            ASSISTENTE ONLINE
                        </span>

                        <h1 class="hero-title">
                            Assistente de estudos
                            <span>disponível 24 horas</span>
                        </h1>

                        <p class="hero-description">
                            Tire dúvidas sobre exames de
                            admissão, universidades, cursos
                            e matérias. Respostas imediatas,
                            sem esperar.
                        </p>

                    </div>
                </div>
            </div>
        </section>


        <!-- ================================================= -->
        <!-- CHAT                                              -->
        <!-- ================================================= -->

        <section class="assistant-content">
            <div class="container">
                <div class="row justify-content-center">
                    <div class="col-lg-9">

                        <div class="chat-card">

                            <!-- AVISO: IA NÃO CONFIGURADA -->
                            <div
                                v-if="configured === false"
                                class="alert alert-warning"
                            >
                                <i
                                    class="bi bi-exclamation-triangle me-2"
                                ></i>
                                O assistente ainda não está
                                configurado no servidor.
                                Contacte o administrador da
                                plataforma.
                            </div>

                            <!-- MENSAGENS -->
                            <div
                                ref="chatBody"
                                class="chat-body"
                            >

                                <div
                                    v-for="(
                                        item,
                                        index
                                    ) in messages"
                                    :key="index"
                                    class="chat-message"
                                    :class="`is-${item.role}`"
                                >

                                    <div class="message-avatar">
                                        <i
                                            :class="
                                                item.role ===
                                                'assistant'
                                                    ? 'bi bi-robot'
                                                    : 'bi bi-person'
                                            "
                                        ></i>
                                    </div>

                                    <div class="message-bubble">
                                        <div class="message-text">
                                            {{ item.content }}
                                        </div>
                                    </div>

                                </div>

                                <!-- INDICADOR DE DIGITAÇÃO -->
                                <div
                                    v-if="sending"
                                    class="chat-message is-assistant"
                                >
                                    <div class="message-avatar">
                                        <i class="bi bi-robot"></i>
                                    </div>

                                    <div class="message-bubble">
                                        <div class="typing">
                                            <span></span>
                                            <span></span>
                                            <span></span>
                                        </div>
                                    </div>
                                </div>

                            </div>

                            <!-- SUGESTÕES -->
                            <div
                                v-if="messages.length <= 1"
                                class="chat-suggestions"
                            >
                                <button
                                    v-for="suggestion in suggestions"
                                    :key="suggestion"
                                    type="button"
                                    class="suggestion-chip"
                                    @click="send(suggestion)"
                                >
                                    {{ suggestion }}
                                </button>
                            </div>

                            <!-- ERRO -->
                            <div
                                v-if="error"
                                class="chat-error"
                            >
                                <i
                                    class="bi bi-exclamation-circle me-2"
                                ></i>
                                {{ error }}
                            </div>

                            <!-- INPUT -->
                            <form
                                class="chat-input"
                                @submit.prevent="send()"
                            >
                                <input
                                    v-model="input"
                                    type="text"
                                    class="form-control"
                                    placeholder="Escreva a sua dúvida..."
                                    maxlength="2000"
                                    :disabled="sending"
                                />

                                <button
                                    type="submit"
                                    class="btn btn-primary send-button"
                                    :disabled="
                                        sending ||
                                        !input.trim()
                                    "
                                >
                                    <span
                                        v-if="sending"
                                        class="spinner-border spinner-border-sm"
                                    ></span>
                                    <i
                                        v-else
                                        class="bi bi-send"
                                    ></i>
                                </button>
                            </form>

                            <div class="chat-note">
                                <i class="bi bi-info-circle me-1"></i>
                                As respostas são geradas por
                                inteligência artificial e podem
                                conter erros. Confirme
                                informações importantes.
                            </div>

                        </div>

                    </div>
                </div>
            </div>
        </section>

    </div>
</template>

<style scoped>

/* ================================================================
   BASE
================================================================ */

.assistant-page {
    min-height: 60vh;
    background: #f8fafc;
    color: #173653;
}


/* ================================================================
   HERO
================================================================ */

.assistant-hero {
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
    border: 1px solid rgba(255, 255, 255, 0.5);
    pointer-events: none;
}

.hero-decoration-one {
    width: 320px;
    height: 320px;
    top: -140px;
    left: -100px;
}

.hero-decoration-two {
    width: 260px;
    height: 260px;
    bottom: -120px;
    right: -70px;
}

.hero-icon {
    width: 44px;
    height: 44px;
    margin: 0 auto 9px;
    border-radius: 14px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: #ffffff;
    border: 1px solid #d2e4ed;
    color: #2d607e;
    font-size: 21px;
}

.hero-badge {
    display: inline-block;
    padding: 6px 13px;
    border-radius: 30px;
    background: rgba(255, 255, 255, .78);
    border: 1px solid #d2e4ed;
    color: #2d607e;
    font-size: 0.7rem;
    font-weight: 800;
    letter-spacing: 2px;
    margin-bottom: 10px;
}

.hero-title {
    font-size: clamp(1.65rem, 3vw, 2.25rem);
    font-weight: 800;
    color: #142f4c;
    margin-bottom: 7px;
    line-height: 1.15;
}

.hero-title span {
    display: block;
    color: #5d7482;
    opacity: 1;
}

.hero-description {
    max-width: 620px;
    margin: 0 auto;
    color: #5d7482;
    font-size: .92rem;
    line-height: 1.55;
}


/* ================================================================
   CHAT
================================================================ */

.assistant-content {
    padding: 30px 0 56px;
}

.chat-card {
    background: white;
    border-radius: 24px;
    border: 1px solid #edf0f5;
    box-shadow: 0 18px 45px rgba(20, 30, 50, 0.07);
    overflow: hidden;
}

.chat-body {
    height: 430px;
    overflow-y: auto;
    padding: 26px;
    background: #f3f8fb;
    display: flex;
    flex-direction: column;
    gap: 16px;
}


/* MENSAGENS */

.chat-message {
    display: flex;
    gap: 10px;
    align-items: flex-end;
}

.chat-message.is-user {
    flex-direction: row-reverse;
}

.message-avatar {
    width: 36px;
    height: 36px;
    min-width: 36px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 16px;
    color: white;
}

.is-assistant .message-avatar {
    background: linear-gradient(135deg, #2d607e, #234d68);
}

.is-user .message-avatar {
    background: linear-gradient(135deg, #2d607e, #234d68);
}

.message-bubble {
    max-width: 78%;
}

.message-text {
    padding: 12px 16px;
    border-radius: 18px;
    font-size: 0.95rem;
    line-height: 1.6;
    white-space: pre-wrap;
    word-break: break-word;
}

.is-assistant .message-text {
    background: white;
    border: 1px solid #e6e9f0;
    border-bottom-left-radius: 6px;
    color: #1f2937;
}

.is-user .message-text {
    background: linear-gradient(135deg, #2d607e, #234d68);
    color: white;
    border-bottom-right-radius: 6px;
}


/* DIGITAÇÃO */

.typing {
    display: inline-flex;
    gap: 5px;
    padding: 14px 16px;
    background: white;
    border: 1px solid #e6e9f0;
    border-radius: 18px;
    border-bottom-left-radius: 6px;
}

.typing span {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: #9aa3b2;
    animation: typing-bounce 1.2s infinite ease-in-out;
}

.typing span:nth-child(2) {
    animation-delay: 0.15s;
}

.typing span:nth-child(3) {
    animation-delay: 0.3s;
}

@keyframes typing-bounce {

    0%,
    60%,
    100% {
        transform: translateY(0);
        opacity: 0.5;
    }

    30% {
        transform: translateY(-5px);
        opacity: 1;
    }

}


/* SUGESTÕES */

.chat-suggestions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    padding: 14px 26px 0;
}

.suggestion-chip {
    border: 1px solid #dfe3ea;
    background: white;
    color: #234d68;
    border-radius: 30px;
    padding: 7px 15px;
    font-size: 0.84rem;
    font-weight: 600;
    transition: 0.2s;
}

.suggestion-chip:hover {
    background: #2d607e;
    border-color: #2d607e;
    color: white;
}


/* ERRO */

.chat-error {
    margin: 14px 26px 0;
    padding: 10px 14px;
    border-radius: 10px;
    background: #fdecea;
    color: #b02a37;
    font-size: 0.88rem;
}


/* INPUT */

.chat-input {
    display: flex;
    gap: 10px;
    padding: 18px 26px 8px;
}

.chat-input .form-control {
    border-radius: 14px;
    padding: 12px 16px;
    border-color: #dfe3ea;
}

.chat-input .form-control:focus {
    border-color: #58bfae;
    box-shadow: 0 0 0 0.2rem rgba(88, 191, 174, 0.15);
}

.send-button {
    width: 48px;
    height: 48px;
    min-width: 48px;
    border-radius: 14px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 18px;
}


/* NOTA */

.chat-note {
    padding: 4px 26px 18px;
    color: #98a2b3;
    font-size: 0.76rem;
}


/* ================================================================
   MOBILE
================================================================ */

@media (max-width: 768px) {

    .assistant-hero {
        padding: 24px 0 22px;
    }

    .hero-title {
        font-size: clamp(1.45rem, 6vw, 1.9rem);
    }

    .assistant-content {
        padding: 22px 0 40px;
    }

    .chat-body {
        height: 380px;
        padding: 18px;
    }

    .chat-input {
        padding: 14px 16px 6px;
    }

    .message-bubble {
        max-width: 85%;
    }

}

</style>
