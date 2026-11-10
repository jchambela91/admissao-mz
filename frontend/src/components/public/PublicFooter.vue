<script setup>
import logoAdmissao from "../../assets/logo-admissao.jpeg";
</script>

<template>

    <footer class="public-footer">

        <div class="container">

            <div class="row g-4">


                <!-- SOBRE -->

                <div class="col-lg-4">

                    <div class="footer-brand">
                        <img :src="logoAdmissao" alt="Admissão MZ — Preparação para o seu futuro" class="footer-logo">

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
                            <router-link :to="{ name: 'ScholarshipsGate' }">
                                Bolsas de Estudo
                            </router-link>
                        </li>

                        <li>
                            <router-link :to="{ name: 'CvGate' }">
                                Criação de CV
                            </router-link>
                        </li>

                        <li>
                            <router-link :to="{ name: 'Universities' }">
                                Cursos
                            </router-link>
                        </li>

                        <li>
                            <router-link :to="{ name: 'Universities', query: { auth: '1' } }">
                                Disciplinas
                            </router-link>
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
                            Bairro Coop, Kampfumu,Maputo, Moçambique
                        </span>

                    </div>

                    <div class="contact-item">

                        <i class="bi bi-telephone-fill"></i>

                        <span>
                            +258 880937092-844182888
                        </span>

                    </div>

                    <div class="contact-item">

                        <i class="bi bi-envelope-fill"></i>

                        <span>
                            info@admissaomz.co.mz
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

    padding: 26px 0 12px;

}

.public-footer .row {
    --bs-gutter-y: 0.75rem;

}


/* BRAND */

.footer-brand {

    display: flex;

    align-items: center;

    gap: 9px;

    margin-bottom: 9px;

}

.footer-logo { display: block; width: 132px; height: 74px; object-fit: contain; flex: 0 0 auto; border-radius: 6px; }

.footer-icon {

    width: 36px;

    height: 36px;

    display: flex;

    align-items: center;

    justify-content: center;

    border-radius: 10px;

    background: #fff4e9;

    color: #e78335;

    font-size: 17px;

}

.footer-brand h5 {

    margin: 0;

    font-weight: 800;

    font-size: 1rem;

}

.footer-brand small {

    color: #98a2b3;

    font-size: 0.72rem;

}


/* DESCRIPTION */

.footer-description {

    color: #98a2b3;

    line-height: 1.45;

    font-size: 0.84rem;

    margin-bottom: 0;

    max-width: 430px;

}


/* TITLES */

.public-footer h6 {

    font-weight: 700;

    margin-bottom: 10px;

    font-size: 0.88rem;

}


/* LIST */

.public-footer ul {

    list-style: none;

    padding: 0;

    margin: 0;

}

.public-footer li {

    margin-bottom: 6px;

    font-size: 0.84rem;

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

    gap: 9px;

    align-items: flex-start;

    margin-bottom: 8px;

    color: #98a2b3;

    font-size: 0.84rem;

}

.contact-item i {

    color: #e78335;

}


/* BOTTOM */

.public-footer hr {

    border-color: rgba(255,255,255,0.1);

    margin: 16px 0 10px;

}

.footer-bottom {

    display: flex;

    justify-content: space-between;

    gap: 10px;

    color: #667085;

    font-size: 11px;

}


@media (max-width: 767px) {

    .footer-bottom {

        flex-direction: column;

        text-align: center;

    }

}

</style>

