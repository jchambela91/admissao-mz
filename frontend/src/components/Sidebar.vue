<script setup>
import logoAdmissao from "../assets/logo-admissao.jpeg";
</script>

<template>
    <aside class="bg-dark text-white min-vh-100 p-3" style="width: 250px;">
        <div class="mb-4">
            <img :src="logoAdmissao" alt="Admissão MZ" class="admin-sidebar-logo">
           
        </div>

        <ul class="nav nav-pills flex-column gap-2">
            <li class="nav-item">
                <router-link to="/admin" class="nav-link text-white">
                    <i class="bi bi-speedometer2 me-2"></i>
                    Painel Administrativo
                </router-link>
            </li>

            <li class="nav-item mt-3">
    <small class="text-secondary text-uppercase fw-semibold px-3">
        Gestão Académica
    </small>
</li>


<li class="nav-item">
    <router-link to="/universities" class="nav-link text-white">
        <i class="bi bi-buildings me-2"></i>
        Universidades
    </router-link>
</li>

<li class="nav-item">
    <router-link to="/courses" class="nav-link text-white">
        <i class="bi bi-buildings me-2"></i>
        Cursos
    </router-link>
</li>

<li class="nav-item">
    <router-link to="/facultades" class="nav-link text-white">
        <i class="bi bi-bank me-2"></i>
        Faculdades
    </router-link>
</li>

<li class="nav-item">
    <router-link to="/disciplinas" class="nav-link text-white">
        <i class="bi bi-book me-2"></i>
        Disciplinas
    </router-link>
</li>

<li class="nav-item">
  <router-link to="/course-subjects"  class="nav-link text-white">
    <i class="bi bi-link-45deg me-2"></i>
    Disciplinas dos Cursos
</router-link>
</li>

<li class="nav-item">
  <router-link to="/topics"  class="nav-link text-white">
    <i class="bi bi-link-45deg me-2"></i>
    Topicos
</router-link>
</li>

<li class="nav-item">
  <router-link to="/questions"  class="nav-link text-white">
    <i class="bi bi-link-45deg me-2"></i>
    Questões
</router-link>
</li>

<li class="nav-item">
  <router-link to="/exams"  class="nav-link text-white">
    <i class="bi bi-book me-2"></i>
    Exames
</router-link>
</li>

<li class="nav-item">
  <router-link to="/study-materials"  class="nav-link text-white">
    <i class="bi bi-journal-text me-2"></i>
    Materiais de estudo
</router-link>

  <router-link to="/assistant" class="nav-link text-white">
    <i class="bi bi-stars me-2"></i>
    Assistente IA
</router-link>
</li>
         


            <li class="nav-item">
                <router-link to="/clients" class="nav-link text-white">
                    <i class="bi bi-people me-2"></i>
                    Clientes
                </router-link>
            </li>


            <li class="nav-item">
                <router-link to="/users" class="nav-link text-white">
                    <i class="bi bi-person-gear me-2"></i>
                    Usuários
                </router-link>
            </li>

            <li class="nav-item">
                <router-link to="/account" class="nav-link text-white">
                    <i class="bi bi-wallet2 me-2"></i>
                    Painel financeiro
                </router-link>
            </li>

            <li class="nav-item">
                <router-link to="/subscriptions" class="nav-link text-white">
                    <i class="bi bi-credit-card me-2"></i>
                    Subscrições e pagamentos
                </router-link>
            </li>

            <li class="nav-item">
                <router-link to="/scholarships" class="nav-link text-white">
                    <i class="bi bi-award me-2"></i>
                    Bolsas de estudo
                </router-link>
            </li>

            <li class="nav-item">
                <router-link to="/promos" class="nav-link text-white">
                    <i class="bi bi-play-btn me-2"></i>
                    Mini vídeos
                </router-link>
            </li>

            <li class="nav-item">
                <router-link to="/uploadPdf" class="nav-link text-white">
                    <i class="bi bi-file-earmark-arrow-up me-2"></i>
                    Documentos de exames
                </router-link>
            </li>

            <li class="nav-item">
                <router-link to="/uploadBulk" class="nav-link text-white">
                    <i class="bi bi-files me-2"></i>
                    Upload em massa
                </router-link>
            </li>

            <li class="nav-item">
                <router-link to="/uploadExcel" class="nav-link text-white">
                    <i class="bi bi-file-earmark-excel me-2"></i>
                    Exames por Excel
                </router-link>
            </li>

            <li class="nav-item">
                <router-link to="/editais" class="nav-link text-white">
                    <i class="bi bi-file-earmark-pdf me-2"></i>
                    Editais
                </router-link>
            </li>

            <li class="nav-item">
                <router-link to="/contacts" class="nav-link text-white">
                    <i class="bi bi-envelope-paper me-2"></i>
                    Contactos
                </router-link>
            </li>
        </ul>
    </aside>
</template>

<style scoped>
.admin-sidebar-logo { display: block; width: 190px; height: 102px; object-fit: contain; padding: 4px; border-radius: 8px; background: #fff; }
</style>
