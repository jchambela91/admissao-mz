<template>

    <a
        href="https://wa.me/258840000000"
        target="_blank"
        rel="noopener noreferrer"
        class="whatsapp-button"
        aria-label="Contactar pelo WhatsApp"
    >

        <i class="bi bi-whatsapp"></i>

        <span>
            Fale connosco
        </span>

    </a>

</template>


<style scoped>

.whatsapp-button {

    position: fixed;

    right: 22px;

    bottom: 22px;

    width: 58px;

    height: 58px;

    border-radius: 50%;

    background: #25d366;

    color: white;

    display: flex;

    align-items: center;

    justify-content: center;

    text-decoration: none;

    font-size: 27px;

    box-shadow:
        0 8px 25px rgba(0,0,0,0.2);

    z-index: 2000;

    transition: 0.25s;

}

.whatsapp-button span {

    position: absolute;

    right: 68px;

    white-space: nowrap;

    background: #101828;

    color: white;

    padding: 7px 12px;

    border-radius: 8px;

    font-size: 13px;

    opacity: 0;

    pointer-events: none;

    transform: translateX(5px);

    transition: 0.2s;

}

.whatsapp-button:hover {

    transform: scale(1.08);

}

.whatsapp-button:hover span {

    opacity: 1;

    transform: translateX(0);

}

</style>

