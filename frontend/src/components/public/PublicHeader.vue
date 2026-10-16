<script setup>
import { useRouter } from "vue-router";

const router = useRouter();

const goToLogin = () => {

    router.push({
        name: "ClientLogin"
    });

};

const goToRegister = () => {

    router.push({
        name: "ClientRegister"
    });

};
</script>


<template>

    <header class="public-header">

        <nav
            class="navbar navbar-expand-lg navbar-light bg-white fixed-top"
        >

            <div class="container">


                <!-- LOGO -->

                <router-link
                    :to="{ name: 'Home' }"
                    class="navbar-brand brand"
                >

                    <div class="brand-icon">

                        <i class="bi bi-mortarboard-fill"></i>

                    </div>

                    <div>

                        <div class="brand-name">
                            ADMISSÃO MZ
                        </div>

                        <small>
                            Preparação para o futuro
                        </small>

                    </div>

                </router-link>


                <!-- MOBILE BUTTON -->

                <button
                    class="navbar-toggler"
                    type="button"
                    data-bs-toggle="collapse"
                    data-bs-target="#publicNavbar"
                    aria-controls="publicNavbar"
                    aria-expanded="false"
                    aria-label="Abrir menu"
                >

                    <span class="navbar-toggler-icon"></span>

                </button>


                <!-- MENU -->

                <div
                    id="publicNavbar"
                    class="collapse navbar-collapse"
                >

                    <ul class="navbar-nav ms-auto align-items-lg-center">


                        <!-- HOME -->

                        <li class="nav-item">

                            <router-link
                                :to="{ name: 'Home' }"
                                class="nav-link"
                            >

                                <i class="bi bi-house-door me-1"></i>

                                Home

                            </router-link>

                        </li>


                        <!-- UNIVERSIDADES -->

                        <li class="nav-item">

                            <router-link
                                :to="{ name: 'Universities' }"
                                class="nav-link"
                            >

                                <i class="bi bi-building me-1"></i>

                                Universidades

                            </router-link>

                        </li>


                        <!-- CADASTRO -->

                        <li class="nav-item">

                            <router-link
                                :to="{ name: 'ClientRegister' }"
                                class="nav-link"
                            >

                                <i class="bi bi-person-plus me-1"></i>

                                Cadastro

                            </router-link>

                        </li>


                        <!-- LOGIN -->

                        <li class="nav-item ms-lg-2">

                            <button
                                type="button"
                                class="btn btn-outline-primary login-button"
                                @click="goToLogin"
                            >

                                <i class="bi bi-box-arrow-in-right me-1"></i>

                                Login

                            </button>

                        </li>


                        <!-- ASSISTENTE -->

                        <li class="nav-item ms-lg-2">

                            <router-link
                                :to="{ name: 'Assistant' }"
                                class="nav-link assistant-link"
                            >

                                <i class="bi bi-robot me-1"></i>

                                Assistente Online

                            </router-link>

                        </li>


                        <!-- CONTACTO -->

                        <li class="nav-item">

                            <router-link
                                :to="{ name: 'Contact' }"
                                class="nav-link"
                            >

                                <i class="bi bi-envelope me-1"></i>

                                Contacto

                            </router-link>

                        </li>

                    </ul>

                </div>

            </div>

        </nav>

        <!-- ESPAÇO DO HEADER FIXO -->

        <div class="header-space"></div>

    </header>

</template>


<style scoped>

.public-header {

    position: relative;

    z-index: 1000;

}


/* NAVBAR */

.navbar {

    min-height: 78px;

    box-shadow:
        0 4px 20px rgba(0, 0, 0, 0.06);

}


/* BRAND */

.brand {

    display: flex;

    align-items: center;

    gap: 10px;

    text-decoration: none;

}

.brand-icon {

    width: 45px;

    height: 45px;

    border-radius: 12px;

    display: flex;

    align-items: center;

    justify-content: center;

    background:
        linear-gradient(
            135deg,
            #0d6efd,
            #084298
        );

    color: white;

    font-size: 22px;

}

.brand-name {

    font-size: 18px;

    font-weight: 800;

    color: #12315c;

    line-height: 1.1;

}

.brand small {

    color: #6c757d;

    font-size: 10px;

}


/* LINKS */

.nav-link {

    font-weight: 500;

    color: #344054;

    padding-left: 12px !important;
    padding-right: 12px !important;

    transition: 0.2s;

}

.nav-link:hover {

    color: #0d6efd;

}

.router-link-active {

    color: #0d6efd !important;

    font-weight: 700;

}


/* LOGIN */

.login-button {

    border-radius: 10px;

    padding: 8px 16px;

    font-weight: 600;

}


/* ASSISTANT */

.assistant-link {

    color: #6f42c1 !important;

}


/* HEADER SPACE */

.header-space {

    height: 78px;

}


/* MOBILE */

@media (max-width: 991px) {

    .navbar-nav {

        padding-top: 15px;

        padding-bottom: 15px;

    }

    .nav-item {

        margin-bottom: 5px;

    }

    .login-button {

        margin-top: 5px;

        margin-bottom: 5px;

    }

}

</style>

