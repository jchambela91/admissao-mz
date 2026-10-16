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
                                    class="btn btn-primary btn-lg send-button mt-4"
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
    background: #f6f8fc;
    color: #1f2937;
}


/* ================================================================
   HERO
================================================================ */

.contact-hero {
    position: relative;
    overflow: hidden;
    padding: 80px 0 60px;
    color: white;
    background:
        linear-gradient(
            135deg,
            #0d6efd,
            #2144a8 60%,
            #172554
        );
}

.hero-decoration {
    position: absolute;
    border-radius: 50%;
    border: 40px solid rgba(255, 255, 255, 0.05);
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
    width: 84px;
    height: 84px;
    margin: 0 auto 18px;
    border-radius: 24px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(255, 255, 255, 0.13);
    border: 1px solid rgba(255, 255, 255, 0.22);
    font-size: 40px;
}

.hero-badge {
    display: inline-block;
    padding: 7px 16px;
    border-radius: 30px;
    background: rgba(255, 255, 255, 0.12);
    font-size: 0.74rem;
    font-weight: 800;
    letter-spacing: 2px;
    margin-bottom: 16px;
}

.hero-title {
    font-size: clamp(2rem, 4vw, 2.8rem);
    font-weight: 800;
    margin-bottom: 14px;
    line-height: 1.15;
}

.hero-title span {
    display: block;
    opacity: 0.85;
}

.hero-description {
    max-width: 640px;
    margin: 0 auto;
    opacity: 0.85;
    line-height: 1.7;
}


/* ================================================================
   FORMULÁRIO
================================================================ */

.contact-content {
    padding: 50px 0 70px;
}

.contact-card {
    background: white;
    border-radius: 24px;
    padding: 40px;
    border: 1px solid #edf0f5;
    box-shadow: 0 18px 45px rgba(20, 30, 50, 0.07);
}

.contact-card-header h2 {
    font-size: 1.5rem;
    font-weight: 800;
    margin-bottom: 6px;
}

.contact-card-header p {
    color: #6b7280;
    margin-bottom: 26px;
}

.form-label {
    font-weight: 600;
    font-size: 0.9rem;
}

.required {
    color: #dc3545;
}

.send-button {
    border-radius: 12px;
    padding: 10px 28px;
    font-weight: 700;
}


/* ================================================================
   MOBILE
================================================================ */

@media (max-width: 768px) {

    .contact-hero {
        padding: 55px 0 45px;
    }

    .contact-card {
        padding: 26px 20px;
    }

}

</style>
