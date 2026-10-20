<script setup>

import PublicHeader from '../components/public/PublicHeader.vue';
import PublicFooter from '../components/public/PublicFooter.vue';
import WhatsAppButton from '../components/public/WhatsAppButton.vue';
</script>

<template>
    <div class="public-layout">

        <!-- HEADER -->

        <PublicHeader />
        <!-- CONTEÚDO -->

        <main>
            <router-view />
        </main>


        <!-- FOOTER -->

        <PublicFooter />


        <!-- WHATSAPP -->

        <WhatsAppButton />

    </div>

</template>


<style scoped>

.public-layout {

    min-height: 100vh;

    display: flex;

    flex-direction: column;

    background: #ffffff;

}

.public-layout main {

    flex: 1;

}

</style>

