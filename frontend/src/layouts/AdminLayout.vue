<script setup>
import Navbar from "../components/Navbar.vue";
import Sidebar from "../components/Sidebar.vue";
</script>

<template>
    <div class="d-flex min-vh-100">
        <Sidebar />
        <div class="flex-grow-1 bg-light">
            <Navbar />
            <main class="p-4">
                <router-view />
            </main>
        </div>
    </div>
</template>