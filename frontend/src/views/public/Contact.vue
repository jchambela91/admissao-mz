<script setup>
import { ref } from "vue";
import api from "../../services/api.js";

// =====================================================
// FORMULÁRIO DE CONTACTO
// =====================================================

const form = ref({
    name: "",
    email: "",
    subject: "",
    message: ""
});

const sending = ref(false);
const success = ref("");
const error = ref("");

const send = async () => {
    success.value = "";
    error.value = "";

    if (!form.value.name.trim()) {
        error.value = "Indique o seu nome.";
        return;
    }

    if (!form.value.email.trim()) {
        error.value = "Indique o seu email.";
        return;
    }

    if (form.value.message.trim().length < 10) {
        error.value =
            "A mensagem deve ter pelo menos 10 caracteres.";
        return;
    }

    sending.value = true;

    try {
        const response = await api.post("/contact", {
            name: form.value.name.trim(),
            email: form.value.email.trim(),
            subject: form.value.subject.trim(),
            message: form.value.message.trim()
        });

        success.value =
            response.data.message ||
            "Mensagem enviada com sucesso.";

        form.value = {
            name: "",
            email: "",
            subject: "",
            message: ""
        };
    } catch (err) {
        console.error("Erro ao enviar contacto:", err);

        error.value =
            err.response?.data?.message ||
            "Não foi possível enviar a mensagem. Tente novamente.";
    } finally {
        sending.value = false;
    }
};
</script>

<template>
    <div class="contact-page">

        <!-- ================================================= -->
        <!-- HERO                                              -->
        <!-- ================================================= -->

        <section class="contact-hero">
            <div class="hero-decoration hero-decoration-one"></div>
            <div class="hero-decoration hero-decoration-two"></div>

            <div class="container position-relative">
                <div class="row justify-content-center text-center">
                    <div class="col-lg-8">

                        <div class="hero-icon">
                            <i class="bi bi-envelope-paper-fill"></i>
                        </div>

                        <span class="hero-badge">
                            <i class="bi bi-envelope me-2"></i>
                            CONTACTO
                        </span>

                        <h1 class="hero-title">
                            Fale connosco
                            <span>estamos aqui para ajudar</span>
                        </h1>

                        <p class="hero-description">
                            Tem dúvidas sobre exames de admissão,
                            universidades ou a plataforma?
                            Envie-nos uma mensagem e respondemos
                            o mais breve possível.
                        </p>

                    </div>
                </div>
            </div>
        </section>


        <!-- ================================================= -->
        <!-- FORMULÁRIO                                        -->
        <!-- ================================================= -->

        <section class="contact-content">
            <div class="container">
                <div class="row justify-content-center">
                    <div class="col-lg-9">

                        <div class="contact-card">

                            <!-- SUCESSO -->
                            <div
                                v-if="success"
                                class="alert alert-success alert-dismissible fade show"
                            >
                                <i class="bi bi-check-circle me-2"></i>
                                {{ success }}

                                <button
                                    type="button"
                                    class="btn-close"
                                    @click="success = ''"
                                ></button>
                            </div>

                            <!-- ERRO -->
                            <div
                                v-if="error"
                                class="alert alert-danger alert-dismissible fade show"
                            >
                                <i class="bi bi-exclamation-triangle me-2"></i>
                                {{ error }}

                                <button
                                    type="button"
                                    class="btn-close"
                                    @click="error = ''"
                                ></button>
                            </div>

                            <div class="contact-card-header">
                                <h2>
                                    Envie uma mensagem
                                </h2>

                                <p>
                                    Preencha os campos abaixo e
                                    a nossa equipa entrará em
                                    contacto consigo.
                                </p>
                            </div>

                            <form @submit.prevent="send">
                                <div class="row g-3">

                                    <!-- NOME -->
                                    <div class="col-md-6">
                                        <label
                                            for="contactName"
                                            class="form-label"
                                        >
                                            Nome completo
                                            <span class="required">*</span>
                                        </label>

                                        <input
                                            id="contactName"
                                            v-model="form.name"
                                            type="text"
                                            class="form-control form-control-lg"
                                            placeholder="O seu nome"
                                            maxlength="150"
                                            required
                                        />
                                    </div>

                                    <!-- EMAIL -->
                                    <div class="col-md-6">
                                        <label
                                            for="contactEmail"
                                            class="form-label"
                                        >
                                            Email
                                            <span class="required">*</span>
                                        </label>

                                        <input
                                            id="contactEmail"
                                            v-model="form.email"
                                            type="email"
                                            class="form-control form-control-lg"
                                            placeholder="seuemail@exemplo.com"
                                            maxlength="150"
                                            required
                                        />
                                    </div>

                                    <!-- ASSUNTO -->
                                    <div class="col-12">
                                        <label
                                            for="contactSubject"
                                            class="form-label"
                                        >
                                            Assunto
                                            <span class="text-muted fw-normal">
                                                (opcional)
                                            </span>
                                        </label>

                                        <input
                                            id="contactSubject"
                                            v-model="form.subject"
                                            type="text"
                                            class="form-control form-control-lg"
                                            placeholder="Ex.: Dúvida sobre o exame de admissão"
                                            maxlength="200"
                                        />
                                    </div>

                                    <!-- MENSAGEM -->
                                    <div class="col-12">
                                        <label
                                            for="contactMessage"
                                            class="form-label"
                                        >
                                            Mensagem
                                            <span class="required">*</span>
                                        </label>

                                        <textarea
                                            id="contactMessage"
                                            v-model="form.message"
                                            class="form-control form-control-lg"
                                            rows="6"
                                            maxlength="3000"
                                            placeholder="Escreva aqui a sua mensagem..."
                                            required
                                        ></textarea>

                                        <div class="form-text">
                                            {{ form.message.length }}/3000 caracteres
                                        </div>
                                    </div>

                                </div>

                                <button
                                    type="submit"
                                    class="btn btn-sm send-button mt-3"
                                    :disabled="sending"
                                >
                                    <span
                                        v-if="sending"
                                        class="spinner-border spinner-border-sm me-2"
                                    ></span>
                                    <i
                                        v-else
                                        class="bi bi-send me-2"
                                    ></i>
                                    {{ sending ? "A enviar..." : "Enviar mensagem" }}
                                </button>
                            </form>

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

.contact-page {
    min-height: 60vh;
    background: #f8fafc;
    color: #173653;
}


/* ================================================================
   HERO
================================================================ */

.contact-hero {
    position: relative;
    overflow: hidden;
    padding: 28px 0 24px;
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
    font-size: 0.7rem;
    font-weight: 800;
    letter-spacing: 2px;
    margin-bottom: 9px;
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
    max-width: 640px;
    margin: 0 auto;
    color: #5d7482;
    font-size: .92rem;
    line-height: 1.55;
}


/* ================================================================
   FORMULÁRIO
================================================================ */

.contact-content {
    padding: 28px 0 48px;
}

.contact-card {
    max-width: 880px;
    margin: 0 auto;
    background: white;
    border-radius: 18px;
    padding: 28px 32px;
    border: 1px solid #e3edf3;
    box-shadow: 0 14px 36px rgba(35, 77, 104, 0.08);
}

.contact-card-header h2 {
    font-size: 1.3rem;
    font-weight: 800;
    margin-bottom: 6px;
}

.contact-card-header p {
    color: #6b7280;
    margin-bottom: 18px;
}

.contact-card .form-control-lg {
    min-height: 44px;
    padding: 9px 12px;
    border-color: #dfe8ef;
    border-radius: 10px;
    color: #173653;
    font-size: .88rem;
}

.contact-card textarea.form-control-lg {
    min-height: 112px;
}

.contact-card .form-control:focus {
    border-color: #6cb3d2;
    box-shadow: 0 0 0 .2rem rgba(48,137,177,.12);
}

.form-label {
    font-weight: 600;
    font-size: 0.9rem;
}

.required {
    color: #dc3545;
}

.send-button {
    border: 0;
    border-radius: 9px;
    padding: 7px 16px;
    color: #fff;
    background: linear-gradient(110deg,#1685b0,#21678f);
    font-size: .82rem;
    font-weight: 700;
}

.send-button:hover:not(:disabled) {
    color: #fff;
    background: linear-gradient(110deg,#11769e,#1a587c);
}


/* ================================================================
   MOBILE
================================================================ */

@media (max-width: 768px) {

    .contact-hero {
        padding: 24px 0 20px;
    }

    .contact-card {
        padding: 22px 18px;
    }

    .contact-content {
        padding: 20px 0 36px;
    }

    .hero-title {
        font-size: clamp(1.45rem, 6vw, 1.9rem);
    }

}

</style>
