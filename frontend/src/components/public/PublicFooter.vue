<template>

    <footer class="public-footer">

        <div class="container">

            <div class="row g-4">


                <!-- SOBRE -->

                <div class="col-lg-4">

                    <div class="footer-brand">

                        <div class="footer-icon">

                            <i class="bi bi-mortarboard-fill"></i>

                        </div>

                        <div>

                            <h5>
                                ADMISSÃO MZ
                            </h5>

                            <small>
                                Plataforma de preparação académica
                            </small>

                        </div>

                    </div>


                    <p class="footer-description">

                        Uma plataforma digital criada para ajudar
                        estudantes a conhecer universidades,
                        cursos, disciplinas e preparar-se melhor
                        para os exames de admissão.

                    </p>

                </div>


                <!-- LINKS -->

                <div class="col-6 col-lg-2">

                    <h6>
                        Plataforma
                    </h6>

                    <ul>

                        <li>
                            <router-link :to="{ name: 'Home' }">
                                Home
                            </router-link>
                        </li>

                        <li>
                            <router-link :to="{ name: 'Universities' }">
                                Universidades
                            </router-link>
                        </li>

                        <li>
                            <router-link :to="{ name: 'ClientRegister' }">
                                Cadastro
                            </router-link>
                        </li>

                        <li>
                            <router-link :to="{ name: 'ClientLogin' }">
                                Login
                            </router-link>
                        </li>

                    </ul>

                </div>


                <!-- RECURSOS -->

                <div class="col-6 col-lg-2">

                    <h6>
                        Recursos
                    </h6>

                    <ul>

                        <li>
                            <router-link :to="{ name: 'Assistant' }">
                                Assistente Online
                            </router-link>
                        </li>

                        <li>
                            <a href="#">
                                Cursos
                            </a>
                        </li>

                        <li>
                            <a href="#">
                                Exames
                            </a>
                        </li>

                        <li>
                            <a href="#">
                                Disciplinas
                            </a>
                        </li>

                    </ul>

                </div>


                <!-- CONTACTOS -->

                <div class="col-lg-4">

                    <h6>
                        Contactos
                    </h6>

                    <div class="contact-item">

                        <i class="bi bi-geo-alt-fill"></i>

                        <span>
                            Maputo, Moçambique
                        </span>

                    </div>

                    <div class="contact-item">

                        <i class="bi bi-telephone-fill"></i>

                        <span>
                            +258 84 XXX XXXX
                        </span>

                    </div>

                    <div class="contact-item">

                        <i class="bi bi-envelope-fill"></i>

                        <span>
                            info@admissao.co.mz
                        </span>

                    </div>

                </div>

            </div>


            <hr>


            <div class="footer-bottom">

                <span>
                    © {{ new Date().getFullYear() }}
                    ADMISSÃO MZ. Todos os direitos reservados.
                </span>

                <span>
                    Preparar hoje. Conquistar amanhã.
                </span>

            </div>

        </div>

    </footer>

</template>


<style scoped>

.public-footer {

    background: #101828;

    color: #ffffff;

    padding: 60px 0 25px;

}


/* BRAND */

.footer-brand {

    display: flex;

    align-items: center;

    gap: 12px;

    margin-bottom: 18px;

}

.footer-icon {

    width: 45px;

    height: 45px;

    display: flex;

    align-items: center;

    justify-content: center;

    border-radius: 12px;

    background: #0d6efd;

    font-size: 21px;

}

.footer-brand h5 {

    margin: 0;

    font-weight: 800;

}

.footer-brand small {

    color: #98a2b3;

}


/* DESCRIPTION */

.footer-description {

    color: #98a2b3;

    line-height: 1.8;

    max-width: 430px;

}


/* TITLES */

.public-footer h6 {

    font-weight: 700;

    margin-bottom: 20px;

}


/* LIST */

.public-footer ul {

    list-style: none;

    padding: 0;

    margin: 0;

}

.public-footer li {

    margin-bottom: 11px;

}

.public-footer a {

    color: #98a2b3;

    text-decoration: none;

    transition: 0.2s;

}

.public-footer a:hover {

    color: #ffffff;

}


/* CONTACT */

.contact-item {

    display: flex;

    gap: 12px;

    align-items: flex-start;

    margin-bottom: 15px;

    color: #98a2b3;

}

.contact-item i {

    color: #0d6efd;

}


/* BOTTOM */

.public-footer hr {

    border-color: rgba(255,255,255,0.1);

    margin: 35px 0 20px;

}

.footer-bottom {

    display: flex;

    justify-content: space-between;

    gap: 20px;

    color: #667085;

    font-size: 13px;

}


@media (max-width: 767px) {

    .footer-bottom {

        flex-direction: column;

        text-align: center;

    }

}

</style>

