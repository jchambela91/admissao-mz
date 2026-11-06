import {
    ADMIN_IDLE_MS,
    SESSION_KEYS,
    clearSessionStorage,
    createIdleWatcher,
    isSessionActive
} from "./sessionGuard.js";

/*
 * ======================================================
 * SESSÃO DO ADMINISTRADOR
 * ======================================================
 *
 * - `isAdminSessionValid()` é usado pelo router para decidir se
 *   /admin pode ser mostrado;
 * - o watcher encerra a sessão após ADMIN_IDLE_MS sem atividade,
 *   mesmo que o PC tenha estado desligado;
 * - `/admin/login?expired=1` permite explicar ao utilizador
 *   porque voltou ao ecrã de login.
 */

export const ADMIN_LOGIN_PATH = "/admin/login";

const keys = SESSION_KEYS.admin;

let watcher = null;
let redirecting = false;

const redirectToLogin = () => {
    // Já estamos no login: não redirecionar outra vez.
    if (window.location.pathname.startsWith(ADMIN_LOGIN_PATH)) {
        return;
    }

    if (redirecting) {
        return;
    }

    redirecting = true;
    window.location.replace(`${ADMIN_LOGIN_PATH}?expired=1`);
};

export const getAdminWatcher = () => {
    if (watcher) {
        return watcher;
    }

    watcher = createIdleWatcher({
        tokenKey: keys.token,
        lastActivityKey: keys.lastActivity,
        idleMs: ADMIN_IDLE_MS,
        onTimeout: () => {
            clearAdminSession();
            redirectToLogin();
        }
    });

    return watcher;
};

export const isAdminSessionValid = () =>
    isSessionActive({
        tokenKey: keys.token,
        lastActivityKey: keys.lastActivity,
        idleMs: ADMIN_IDLE_MS
    });

/** Chamado depois de um login bem-sucedido. */
export const startAdminSession = (token, user) => {
    localStorage.setItem(keys.token, token);
    localStorage.setItem(keys.user, JSON.stringify(user));

    const adminWatcher = getAdminWatcher();

    adminWatcher.touch();
    adminWatcher.start();
};

/** Garante que o watcher está ativo (usado pelo router). */
export const ensureAdminWatcher = () => {
    if (isAdminSessionValid()) {
        getAdminWatcher().start();
        return;
    }

    getAdminWatcher().stop();
};

export const clearAdminSession = () => {
    getAdminWatcher().stop();
    clearSessionStorage(keys);
};

/** Sessão recusada pelo servidor (401): limpa e volta ao login. */
export const expireAdminSession = () => {
    clearAdminSession();
    redirectToLogin();
};
