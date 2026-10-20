import { defineStore } from "pinia";
import { ref, computed } from "vue";

import api from "../services/api.js";


export const useClientAuthStore = defineStore("clientAuth",() => {

        const token = ref(localStorage.getItem("client_token") || null);
        const client = ref(JSON.parse(localStorage.getItem("client_data") || "null"));

        const loading = ref(false);

        /*| Tempo máximo sem atividade.30 minutos = 30 * 60 * 1000 */
         
        const INACTIVITY_TIME =  30 * 60 * 1000;

        let inactivityTimer = null;
        let activityListenersStarted = false;

        const isAuthenticated = computed(() => {
            return !!token.value;
        });

        const saveSession = (data) => {
            token.value = data.token;
            client.value = data.client;
            localStorage.setItem(
                "client_token",
                data.token
            );

            localStorage.setItem(
                "client_data",
                JSON.stringify(data.client)
            );

        };


        const clearSession = () => {
            token.value = null;
            client.value = null;
            localStorage.removeItem(
                "client_token"
            );
            localStorage.removeItem(
                "client_data"
            );
        };

        const stopInactivityTimer = () => {
            if (inactivityTimer) {
                clearTimeout(
                    inactivityTimer
                );
                inactivityTimer = null;
            }
        };

        const removeActivityListeners = () => {
            if (!activityListenersStarted) {
                return;
            }
            window.removeEventListener(
                "mousemove",
                resetInactivityTimer
            );

            window.removeEventListener(
                "mousedown",
                resetInactivityTimer
            );

            window.removeEventListener(
                "keydown",
                resetInactivityTimer
            );

            window.removeEventListener(
                "scroll",
                resetInactivityTimer
            );

            window.removeEventListener(
                "touchstart",
                resetInactivityTimer
            );

            window.removeEventListener(
                "click",
                resetInactivityTimer
            );


            activityListenersStarted = false;

        };

        const automaticLogout = () => {
            console.log(
                "Sessão encerrada por inatividade."
            );
            clearSession();
            stopInactivityTimer();
            removeActivityListeners();

            window.location.replace(
                "/login"
            );

        };


        function resetInactivityTimer() {  
            if (!token.value) {
                stopInactivityTimer();
                return;
            }
            stopInactivityTimer();
            inactivityTimer = setTimeout(
                automaticLogout,
                INACTIVITY_TIME
            );

        }

        const startInactivityTimer = () => {

            if (!token.value) {
                return;
            }
            if (!activityListenersStarted) {
                window.addEventListener(
                    "mousemove",
                    resetInactivityTimer
                );

                window.addEventListener(
                    "mousedown",
                    resetInactivityTimer
                );

                window.addEventListener(
                    "keydown",
                    resetInactivityTimer
                );

                window.addEventListener(
                    "scroll",
                    resetInactivityTimer
                );

                window.addEventListener(
                    "touchstart",
                    resetInactivityTimer
                );

                window.addEventListener(
                    "click",
                    resetInactivityTimer
                );


                activityListenersStarted = true;

            }


            resetInactivityTimer();

        };


        // =====================================================
        // REGISTAR
        // =====================================================

        const register = async (formData) => {

            loading.value = true;
            try {
                const response = await api.post("/client-auth/register",formData);
                return response.data;
            } finally {
                loading.value = false;
            }
        };

        const login = async (email,password) => {
            loading.value = true;
            try {
                const response = await api.post("/client-auth/login",{email,password});
                saveSession(response.data);
                startInactivityTimer();
                return response.data;
            } finally {
                loading.value = false;
            }
        };

        const getMe = async () => {
            if (!token.value) {
                return null;
            }
            try {
                const response = await api.get("/client-auth/me");
                client.value = response.data.client;
                localStorage.setItem("client_data",JSON.stringify(client.value));
                startInactivityTimer();
                return client.value;
            } catch (error) {

                if (error.response?.status === 401 || error.response?.status === 403){
                    clearSession();
                    stopInactivityTimer();
                    removeActivityListeners();
                }
                throw error;
            }
        };

        const logout = () => {
            console.log(
                "A terminar sessão..."
            );
            stopInactivityTimer();
            removeActivityListeners();
            clearSession();
        };

        if (token.value) {
            startInactivityTimer();
        }

        /*
         * O interceptor da API apaga o localStorage quando o
         * token expira, mas a memória do store continua viva —
         * sem isto, o utilizador continua a parecer autenticado
         * até fechar o browser.
         */

        window.addEventListener(
            "client-session-expired",
            () => {
                if (!token.value) {
                    return;
                }

                clearSession();
                stopInactivityTimer();
                removeActivityListeners();

                window.location.replace("/login");
            }
        );

        return {token,client,loading,isAuthenticated,register,login,getMe,
            logout,startInactivityTimer,stopInactivityTimer
        };

    }
);

