
<script setup>
import { ref, onMounted, onBeforeUnmount, computed } from "vue";
import { useRouter } from "vue-router";

const router = useRouter();

const statusText = ref("A validar sessão...");
const progress = ref(0);

const timers = [];

const user = computed(() => {
     const storedUser = localStorage.getItem("user");
    if (!storedUser){return null;}
    try {
        return JSON.parse(storedUser);
    } catch (error) {
        return null;
    }
});

const userPhoto = computed(() => {
    if (!user.value?.photo) {
        return "/default.png";
    }
    return `${import.meta.env.VITE_API_BASE_URL}/uploads/${user.value.photo}`;
});

const handleImageError = (event) => {

    if (
        event.target.src.endsWith(
            "/default.png"
        )
    ) {
        return;
    }

    event.target.src =
        "/default.png";
};

const redirectToDashboard = () => {
    router.push("/admin");
};

onMounted(() => {
    const token = localStorage.getItem("token");
    if (!token || !user.value) {
        router.replace("/admin/login");
        return;
    }

    timers.push(
        setTimeout(() => {
            statusText.value = "Sessão validada com sucesso.";
            progress.value = 35;
        }, 400)
    );

    timers.push(
        setTimeout(() => {
            statusText.value = "A carregar permissões do utilizador...";
            progress.value = 65;
        }, 1200)
    );

    timers.push(
        setTimeout(() => {
            statusText.value = "A preparar o painel principal...";
            progress.value = 90;
        }, 2000)
    );

    timers.push(
        setTimeout(() => {
            statusText.value = "Tudo pronto!";
            progress.value = 100;
        }, 2700)
    );

    timers.push(
        setTimeout(() => {
            redirectToDashboard();
        }, 4000)
    );

});

onBeforeUnmount(() => {
    timers.forEach(timer => clearTimeout(timer));
});
</script>

<template>

    <div class="auth-page">

        <div class="auth-card">

            <img
                :src="userPhoto"
                class="user-photo"
                :alt="user?.name || 'Utilizador'"
                @error="handleImageError"
            >

            <h3>
                Olá, {{ user?.name || "Utilizador" }}
            </h3>

            <div class="welcome">
                Estamos a preparar o seu ambiente.
            </div>

            <div class="loader"></div>

            <div class="status">
                <i
                    v-if="progress === 100"
                    class="bi bi-check-circle-fill me-1 text-success"
                ></i>

                {{ statusText }}
            </div>

            <div class="progress auth-progress">

                <div
                    class="progress-bar-custom"
                    :style="{ width: progress + '%' }"
                ></div>

            </div>

            <div class="secure">
                <i class="bi bi-lock-fill"></i>
                Ambiente seguro
            </div>

        </div>

    </div>

</template>

<style scoped>

* {
    box-sizing: border-box;
}

.auth-page {
    margin: 0;
    min-height: 100vh;

    font-family:
        Arial,
        sans-serif;

    background:
        linear-gradient(
            135deg,
            #071426,
            #0d2c45,
            #124f65
        );

    display: flex;
    align-items: center;
    justify-content: center;

    overflow: hidden;
}

.auth-card {
    width: 420px;
    max-width: 92%;

    background:
        rgba(
            255,
            255,
            255,
            .98
        );

    border-radius: 22px;

    padding:
        40px
        35px;

    text-align: center;

    box-shadow:
        0
        25px
        70px
        rgba(
            0,
            0,
            0,
            .35
        );
}

.user-photo {
    width: 90px;
    height: 90px;

    object-fit: cover;

    border-radius: 50%;

    border:
        4px
        solid
        #fff;

    box-shadow:
        0
        5px
        20px
        rgba(
            0,
            0,
            0,
            .18
        );

    margin-bottom: 18px;
}

.auth-card h3 {
    font-size: 22px;

    font-weight: 700;

    margin-bottom: 5px;

    color: #14213d;
}

.welcome {
    color: #68717e;

    font-size: 14px;

    margin-bottom: 30px;
}

.loader {
    width: 48px;
    height: 48px;

    border:
        4px
        solid
        #e7edf2;

    border-top-color:
        #0d6efd;

    border-radius: 50%;

    margin:
        0
        auto
        25px;

    animation:
        spin
        .8s
        linear
        infinite;
}

@keyframes spin {

    to {
        transform:
            rotate(360deg);
    }

}

.status {
    color: #536273;
    font-size: 14px;
    height: 24px;
    line-height: 24px;
    margin-bottom: 16px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.auth-progress {
    height: 7px;

    border-radius: 20px;

    background: #edf1f5;

    overflow: hidden;
}

.progress-bar-custom {
    height: 100%;

    width: 0;

    background:
        linear-gradient(
            90deg,
            #0d6efd,
            #00bcd4
        );

    border-radius: 20px;

    transition:
        width
        .5s
        ease;
}

.secure {
    margin-top: 22px;

    font-size: 12px;

    color: #8b95a3;
}

.secure i {
    color: #28a745;
}

</style>