import { getSubscriptionSnapshot, hasStudyAccess } from "./clientSubscription.js";

/*
 * Demonstracao gratuita de 60 minutos.
 *
 * Depois do cadastro o aluno entra no painel e ve faculdades,
 * cursos, disciplinas e exames. Quando o tempo acaba, segue para
 * o painel de subscricao.
 *
 * O servidor continua a ser a autoridade sobre a subscricao; o
 * tempo fica guardado no browser, associado a conta criada.
 */

const TRIAL_KEY = "client_trial";

export const TRIAL_MS = 60 * 60 * 1000;

const read = () => {
    try {
        return JSON.parse(localStorage.getItem(TRIAL_KEY) || "null");
    } catch {
        return null;
    }
};

const owner = (client) =>
    String(client?.id || client?.email || "").trim().toLowerCase();

export const startTrial = (client) => {
    const existing = read();
    const account = owner(client);

    if (existing?.started_at && (!existing.account || existing.account === account)) {
        return existing;
    }

    const trial = { started_at: Date.now(), account };
    localStorage.setItem(TRIAL_KEY, JSON.stringify(trial));
    return trial;
};

export const clearTrial = () => localStorage.removeItem(TRIAL_KEY);

export const hasTrialStarted = () => Boolean(read()?.started_at);

export const trialRemainingMs = (client) => {
    const trial = read();

    if (!trial?.started_at) return 0;

    const account = owner(client);

    // A demonstracao pertence a conta que a iniciou.
    if (trial.account && account && trial.account !== account) return 0;

    return Math.max(0, trial.started_at + TRIAL_MS - Date.now());
};

export const isTrialActive = (client) => trialRemainingMs(client) > 0;

export const trialClock = (ms) => {
    const total = Math.max(0, Math.ceil(Number(ms || 0) / 1000));
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const seconds = String(total % 60).padStart(2, "0");

    if (hours > 0) {
        return hours + ":" + String(minutes).padStart(2, "0") + ":" + seconds;
    }

    return minutes + ":" + seconds;
};

/*
 * Vigia global. Quando o tempo acaba, o aluno vai para o painel de
 * subscricao (a nao ser que ja tenha uma subscricao valida).
 */
export const startTrialWatcher = (router) => {
    let checking = false;
    let finished = false;

    window.setInterval(async () => {
        const route = router.currentRoute.value;

        if (!route.path.startsWith("/client/")) return;
        if (route.path.startsWith("/client/subscription")) return;
        if (!localStorage.getItem("client_token")) return;
        if (!hasTrialStarted()) return;

        const client = JSON.parse(localStorage.getItem("client_data") || "null");

        if (isTrialActive(client)) {
            finished = false;
            return;
        }

        if (finished || checking) return;

        checking = true;

        try {
            const summary = await getSubscriptionSnapshot(true);

            if (!hasStudyAccess(summary?.subscription?.status)) {
                finished = true;
                router.push({ name: "ClientSubscription", query: { blocked: "1" } });
            }
        } catch {
            // Sem rede para confirmar: tenta outra vez no segundo seguinte.
        } finally {
            checking = false;
        }
    }, 1000);
};
