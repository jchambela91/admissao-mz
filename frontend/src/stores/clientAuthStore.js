import { defineStore } from "pinia";
import { ref, computed } from "vue";

import api from "../services/api.js";
import { startTrial } from "../utils/clientTrial.js";
import {
    CLIENT_IDLE_MS,
    SESSION_KEYS,
    createIdleWatcher,
    isSessionActive,
    clearSessionStorage,
    writeTimestamp
} from "../utils/sessionGuard.js";

const keys = SESSION_KEYS.client;
const LOGIN_PATH = "/login";

export const useClientAuthStore = defineStore("clientAuth", () => {

    const token = ref(localStorage.getItem(keys.token) || null);
    const client = ref(JSON.parse(localStorage.getItem(keys.user) || "null"));

    const loading = ref(false);

    const isAuthenticated = computed(() => {
        return !!token.value;
    });

    /*
     * ------------------------------------------------------------------
     * INATIVIDADE
     * ------------------------------------------------------------------
     * O relógio deixou de ser apenas um `setTimeout` em memória: o
     * instante da última atividade fica em localStorage, por isso
     * sobrevive a fechar o browser e a desligar o computador. O
     * timer serve só para reavaliar; quem decide é o timestamp.
     */

    const automaticLogout = () => {
        clearSession();
        watcher.stop();
        window.location.replace(LOGIN_PATH);
    };

    const watcher = createIdleWatcher({
        tokenKey: keys.token,
        lastActivityKey: keys.lastActivity,
        idleMs: CLIENT_IDLE_MS,
        onTimeout: automaticLogout
    });

    const saveSession = (data) => {
        token.value = data.token;
        client.value = data.client;

        localStorage.setItem(keys.token, data.token);
        localStorage.setItem(keys.user, JSON.stringify(data.client));

        // Marca o início da sessão para o controlo de inatividade.
        writeTimestamp(keys.lastActivity);
    };

    const clearSession = () => {
        token.value = null;
        client.value = null;
        clearSessionStorage(keys);
    };

    const startInactivityTimer = () => {
        if (!token.value) {
            return;
        }

        watcher.start();
    };

    const stopInactivityTimer = () => {
        watcher.stop();
    };


    // =====================================================
    // REGISTAR
    // =====================================================

    // Cria a conta pendente e envia o código de confirmação
    // pelo canal escolhido ("email" ou "sms").
    const register = async (formData) => {

        loading.value = true;
        try {
            const response = await api.post("/client-auth/register",formData);

            // Cadastro com confirmação automática: o servidor devolve o
            // token e a sessão fica logo iniciada.
            if (response.data?.token) {
                saveSession(response.data);
                startInactivityTimer();
                // Demonstracao de 60 minutos a partir do cadastro.
                startTrial(response.data.client);
            }

            return response.data;
        } finally {
            loading.value = false;
        }
    };

    const verifyRegistration = async ({ identifier, code, referral }) => {

        loading.value = true;
        try {
            const response = await api.post("/client-auth/register/verify", {
                identifier,
                code,
                referral
            });

            saveSession(response.data);
            startInactivityTimer();
            startTrial(response.data.client);

            return response.data;
        } finally {
            loading.value = false;
        }
    };

    const resendRegistration = async ({ identifier, channel }) => {

        loading.value = true;
        try {
            const response = await api.post("/client-auth/register/resend", {
                identifier,
                channel
            });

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

    const requestOtp = async (identifier) => {
        loading.value = true;
        try {
            const response = await api.post("/client-auth/otp/request", { identifier });
            return response.data;
        } finally {
            loading.value = false;
        }
    };

    const verifyOtp = async (identifier, code) => {
        loading.value = true;
        try {
            const response = await api.post("/client-auth/otp/verify", { identifier, code });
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
            localStorage.setItem(keys.user,JSON.stringify(client.value));
            startInactivityTimer();
            return client.value;
        } catch (error) {

            if (error.response?.status === 401 || error.response?.status === 403){
                clearSession();
                stopInactivityTimer();
            }
            throw error;
        }
    };

    const logout = () => {
        stopInactivityTimer();
        clearSession();
    };

    /*
     * Ao carregar a aplicação, só continua autenticado quem ainda
     * tem uma sessão válida. Uma sessão de ontem é limpa aqui, em
     * vez de aparecer no ecrã como se estivesse ativa.
     */
    if (token.value) {

        const active = isSessionActive({
            tokenKey: keys.token,
            lastActivityKey: keys.lastActivity,
            idleMs: CLIENT_IDLE_MS
        });

        if (active) {
            startInactivityTimer();
        } else {
            clearSession();
        }
    }

    /*
     * O interceptor da API apaga o localStorage quando o token
     * expira, mas a memória do store continua viva — sem isto, o
     * utilizador continua a parecer autenticado até fechar o browser.
     */

    window.addEventListener(
        "client-session-expired",
        () => {
            if (!token.value) {
                return;
            }

            clearSession();
            stopInactivityTimer();

            window.location.replace(LOGIN_PATH);
        }
    );

    return {token,client,loading,isAuthenticated,register,verifyRegistration,resendRegistration,
        login,requestOtp,verifyOtp,getMe,
        logout,startInactivityTimer,stopInactivityTimer
    };

});
