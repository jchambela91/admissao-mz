/*
 * ======================================================
 * CONTROLO DE SESSÃO NO BROWSER
 * ======================================================
 *
 * Porque não basta um setTimeout:
 *
 *   - o `setTimeout` só conta enquanto a aba está viva. Se o
 *     computador for desligado/suspenso (é o caso do utilizador
 *     que desliga à noite), o timer desaparece e, ao abrir de
 *     manhã, recomeçaria do zero — a sessão parecia "eterna";
 *   - o token em `localStorage` também não expira sozinho: o
 *     router só olhava para a sua existência.
 *
 * A solução é guardar o instante da última atividade (`*_last_activity`)
 * e decidir sempre a partir dele. O `setTimeout` passa a ser apenas um
 * aviso para reavaliar; a verdade está no timestamp persistido.
 */

export const SESSION_KEYS = {
    admin: {
        token: "token",
        user: "user",
        lastActivity: "admin_last_activity"
    },
    client: {
        token: "client_token",
        user: "client_data",
        lastActivity: "client_last_activity"
    }
};

/* Política de inatividade (deve coincidir com o backend). */
export const ADMIN_IDLE_MS = 15 * 60 * 1000; // 15 minutos
export const CLIENT_IDLE_MS = 30 * 60 * 1000; // 30 minutos

// Não escrever no localStorage a cada mousemove.
const WRITE_THROTTLE_MS = 5000;

// Eventos que contam como atividade do utilizador.
const ACTIVITY_EVENTS = [
    "mousemove",
    "mousedown",
    "keydown",
    "scroll",
    "touchstart",
    "click"
];

export const readTimestamp = (key) => {
    const value = Number(localStorage.getItem(key));

    return Number.isFinite(value) && value > 0 ? value : null;
};

export const writeTimestamp = (key, value = Date.now()) => {
    localStorage.setItem(key, String(value));
};

/**
 * Lê o payload do JWT sem validar a assinatura.
 * A assinatura é responsabilidade do servidor; aqui só interessa
 * saber quando o token deixa de ser aceite para não mostrar a UI
 * de admin como se a sessão estivesse viva.
 */
export const decodeJwtPayload = (token) => {
    try {
        const payload = String(token).split(".")[1];

        if (!payload) {
            return null;
        }

        const base64 = payload
            .replace(/-/g, "+")
            .replace(/_/g, "/")
            .padEnd(Math.ceil(payload.length / 4) * 4, "=");

        const binary = atob(base64);
        const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));

        return JSON.parse(new TextDecoder().decode(bytes));
    } catch (error) {
        return null;
    }
};

export const isTokenExpired = (token, skewSeconds = 30) => {
    const payload = decodeJwtPayload(token);

    // Token ilegível ou sem `exp` não é de confiança.
    if (!payload || !Number.isFinite(payload.exp)) {
        return true;
    }

    // Pequena margem para não usar um token que expira a caminho.
    return Date.now() >= payload.exp * 1000 - skewSeconds * 1000;
};

export const isIdleExpired = (lastActivityKey, idleMs) => {
    const lastActivity = readTimestamp(lastActivityKey);

    // Sem registo de atividade não há como provar que a sessão
    // está viva — obriga a novo login (limpa sessões antigas).
    if (!lastActivity) {
        return true;
    }

    return Date.now() - lastActivity >= idleMs;
};

export const isSessionActive = ({
    tokenKey,
    lastActivityKey,
    idleMs
}) => {
    const token = localStorage.getItem(tokenKey);

    if (!token) {
        return false;
    }

    return !isTokenExpired(token) && !isIdleExpired(lastActivityKey, idleMs);
};

export const clearSessionStorage = (keys) => {
    localStorage.removeItem(keys.token);
    localStorage.removeItem(keys.user);
    localStorage.removeItem(keys.lastActivity);
};

/**
 * Cria um watcher de inatividade para uma sessão.
 *
 * @returns {{start: Function, stop: Function, verify: Function, touch: Function}}
 */
export const createIdleWatcher = ({
    tokenKey,
    lastActivityKey,
    idleMs,
    onTimeout
}) => {
    let timer = null;
    let started = false;
    let lastPersistedAt = 0;

    const clearTimer = () => {
        if (timer) {
            clearTimeout(timer);
            timer = null;
        }
    };

    const persist = (force = false) => {
        const now = Date.now();

        if (!force && now - lastPersistedAt < WRITE_THROTTLE_MS) {
            return;
        }

        lastPersistedAt = now;
        writeTimestamp(lastActivityKey, now);
    };

    const expire = () => {
        clearTimer();
        onTimeout();
    };

    /*
     * Verifica o tempo REAL decorrido antes de encerrar. Assim:
     *   - depois de o PC dormir/desligar, a primeira verificação
     *     já vê as horas que passaram e encerra a sessão;
     *   - outra aba a trabalhar (que vai atualizando o timestamp)
     *     impede que esta aba encerre a sessão sozinha.
     */
    const verify = () => {
        const token = localStorage.getItem(tokenKey);

        if (!token) {
            clearTimer();
            return;
        }

        if (isTokenExpired(token) || isIdleExpired(lastActivityKey, idleMs)) {
            expire();
            return;
        }

        clearTimer();
        timer = setTimeout(verify, idleMs);
    };

    const handleActivity = () => {
        if (!localStorage.getItem(tokenKey)) {
            clearTimer();
            return;
        }

        persist();
        verify();
    };

    const handleVisibility = () => {
        if (document.visibilityState === "visible") {
            verify();
        }
    };

    const handleStorage = (event) => {
        if (event.key === tokenKey && !event.newValue) {
            // Sessão terminada noutra aba (logout ou inatividade).
            expire();
            return;
        }

        if (event.key === lastActivityKey && event.newValue) {
            // Outra aba está ativa: só reavaliar, sem escrever por cima.
            verify();
        }
    };

    const stop = () => {
        clearTimer();

        if (!started) {
            return;
        }

        ACTIVITY_EVENTS.forEach((name) => {
            window.removeEventListener(name, handleActivity);
        });

        document.removeEventListener("visibilitychange", handleVisibility);
        window.removeEventListener("storage", handleStorage);
        window.removeEventListener("focus", verify);
        window.removeEventListener("pageshow", verify);

        started = false;
    };

    const start = () => {
        if (!localStorage.getItem(tokenKey)) {
            return;
        }

        if (!readTimestamp(lastActivityKey)) {
            persist(true);
        }

        if (!started) {
            ACTIVITY_EVENTS.forEach((name) => {
                window.addEventListener(name, handleActivity, { passive: true });
            });

            document.addEventListener("visibilitychange", handleVisibility);
            window.addEventListener("storage", handleStorage);
            window.addEventListener("focus", verify);
            window.addEventListener("pageshow", verify);

            started = true;
        }

        verify();
    };

    return {
        start,
        stop,
        verify,
        touch: () => persist(true)
    };
};
