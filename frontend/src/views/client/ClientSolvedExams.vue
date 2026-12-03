<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import api from "../../services/api.js";
import { useClientAuthStore } from "../../stores/clientAuthStore.js";
import ClientHeader from "../../components/client/ClientHeader.vue";
import ClientSidebar from "../../components/client/ClientSidebar.vue";

const authStore = useClientAuthStore();

const loading = ref(true);
const error = ref("");
const success = ref("");
const exams = ref([]);
const panel = ref(null);
const simulated = ref(true);
const search = ref("");
const subjectFilter = ref("");
const universityFilter = ref("");

// =====================================================
// DESBLOQUEIO POR GRUPO (185 MT)
//
// A subscrição abre a página; cada grupo (disciplina +
// universidade) é pago à parte e só fica disponível para
// download depois de o admin validar o pedido.
// =====================================================

const unlocks = ref([]);
const unlockAccess = ref([]);
const unlockGroup = ref(null);
const unlockPhone = ref("");
const unlockProvider = ref("mpesa");
const unlockBusy = ref(false);
const unlockError = ref("");
const unlockNotice = ref("");

const UNLOCK_PRICE = 185;

// =====================================================
// EXAMES FREQUENTES (35 MT)
//
// A colecção da pasta de exames frequentes é vendida
// como um único ZIP, com o mesmo circuito de validação
// manual do administrador.
// =====================================================

const frequentPacks = ref([]);
const frequentUnlock = ref(null);
const frequentBusy = ref(null);
const frequentError = ref("");

const FREQUENT_PRICE = 35;

const frequentAccessFor = (pack) =>
    unlockAccess.value.find(
        (item) => item.scope === "frequent_questions" && item.group_key === pack.key
    ) || null;

const frequentPendingFor = (pack) =>
    unlocks.value.find(
        (item) =>
            item.scope === "frequent_questions" &&
            item.group_key === pack.key &&
            item.status === "pending"
    ) || null;

const openFrequentUnlock = (pack) => {
    frequentUnlock.value = frequentUnlock.value === pack.key ? null : pack.key;
    frequentError.value = "";

    if (!unlockPhone.value) {
        const digits = String(authStore.client?.phone || "").replace(/\D/g, "");
        unlockPhone.value = digits.startsWith("258") ? digits.slice(3) : digits;
    }
};

const requestFrequent = async (pack) => {
    unlockBusy.value = true;
    frequentError.value = "";

    try {
        const response = await api.post("/download-unlocks", {
            scope: "frequent_questions",
            group_key: pack.key,
            group_label: pack.label,
            provider: unlockProvider.value,
            phone: unlockPhone.value
        });

        unlockNotice.value = response.data?.message || "Pedido registado.";
        frequentUnlock.value = null;
        await load(true);
    } catch (err) {
        frequentError.value =
            err.response?.data?.message || "Não foi possível registar o pedido.";
    } finally {
        unlockBusy.value = false;
    }
};

const downloadFrequent = async (pack) => {
    frequentBusy.value = pack.key;
    frequentError.value = "";

    try {
        const response = await api.get(pack.download_url, {
            responseType: "blob"
        });

        const url = URL.createObjectURL(
            new Blob([response.data], { type: "application/zip" })
        );

        const link = document.createElement("a");
        link.href = url;
        link.download = `${pack.key}.zip`;
        document.body.appendChild(link);
        link.click();
        link.remove();

        window.setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (err) {
        frequentError.value =
            err.response?.status === 403
                ? "Este pacote ainda não está desbloqueado."
                : "Não foi possível preparar o pacote.";
    } finally {
        frequentBusy.value = null;
    }
};

const unlockFor = (group) =>
    unlockAccess.value.find((item) => item.group_key === group.key) || null;

const pendingUnlockFor = (group) =>
    unlocks.value.find(
        (item) => item.group_key === group.key && item.status === "pending"
    ) || null;

const unlockExpiry = (group) => {
    const access = unlockFor(group);
    if (!access?.expires_at) return "";

    return new Date(access.expires_at).toLocaleDateString("pt-MZ", {
        day: "2-digit",
        month: "long",
        year: "numeric"
    });
};

const openUnlock = (group) => {
    unlockGroup.value = unlockGroup.value === group.key ? null : group.key;
    unlockError.value = "";
    unlockNotice.value = "";

    if (!unlockPhone.value) {
        const digits = String(authStore.client?.phone || "").replace(/\D/g, "");
        unlockPhone.value = digits.startsWith("258") ? digits.slice(3) : digits;
    }
};

const sendUnlockRequest = async (group) => {
    unlockBusy.value = true;
    unlockError.value = "";

    try {
        const response = await api.post("/download-unlocks", {
            scope: "solved_exams",
            group_key: group.key,
            group_label: group.label,
            exam_ids: group.exams.map((exam) => exam.id),
            provider: unlockProvider.value,
            phone: unlockPhone.value
        });

        unlockNotice.value = response.data?.message || "Pedido registado.";
        unlockGroup.value = null;
        await load(true);
    } catch (err) {
        unlockError.value =
            err.response?.data?.message || "Não foi possível registar o pedido.";
    } finally {
        unlockBusy.value = false;
    }
};

// Universidades com exames resolvidos (UEM, UP, ...) para os
// botões transparentes de filtro.
// Ordem pedida para os botões de filtro: UEM, UP, ISCISA,
// ACADEMIA MILITAR e ES. Qualquer outra universidade fica no
// fim, por ordem alfabética.
const UNIVERSITY_ORDER = ["uem", "up", "iscisa", "academia militar", "es"];

const normalizeUniversity = (value) =>
    String(value || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();

const universityRank = (university) => {
    const names = [university.name, university.fullName].map(normalizeUniversity);
    const index = UNIVERSITY_ORDER.findIndex((key) => names.includes(key));

    return index === -1 ? UNIVERSITY_ORDER.length : index;
};

const universities = computed(() => {
    const map = new Map();

    for (const exam of exams.value) {
        const university = exam.university || {};
        const id = university.id || exam.university_id;

        if (!id) continue;

        const entry = map.get(id) || {
            id,
            name: university.short_name || university.name || `Universidade ${id}`,
            fullName: university.name || "",
            count: 0
        };

        entry.count += 1;
        map.set(id, entry);
    }

    return [...map.values()].sort(
        (a, b) =>
            universityRank(a) - universityRank(b) ||
            a.name.localeCompare(b.name, "pt")
    );
});

/*
 * Publicidade no topo do cartão: uma imagem por disciplina e
 * universidade. As imagens vivem em public/publicidade e foram
 * reduzidas (900px de largura, JPEG) para não pesar a página.
 */
const POSTER_SLUGS = {
    matematica: "matematica",
    fisica: "fisica",
    quimica: "quimica",
    biologia: "biologia",
    historia: "historia",
    geografia: "geografia",
    portugues: "portugues",
    ingles: "ingles",
    filosofia: "filosofia",
    frances: "frances",
    desenho: "desenho",
    anestesia: "anestesia",

    // A prova escrita de Teatro e o Inquérito Sociolinguístico usam o
    // mesmo cartaz (o Inquérito é a prova usada nos cursos de Teatro).
    "prova escrita de teatro": "teatro",
    "inquerito sociolinguistico": "teatro",
    "prova escrita de musica": "musica"
};

// Hífens contam como separador: "Inquérito-Sociolinguístico" tem de
// produzir "inquerito sociolinguistico" e não "inqueritosociolinguistico".
const normalizeKey = (value) =>
    String(value || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z]+/g, " ")
        .trim();

// Cada cartaz é publicado por instituição + disciplina
// (public/publicidade/<code>-<disciplina>.jpg). Sem cartaz,
// o cartão aparece só com o texto.
const POSTER_UNIVERSITIES = [
    [/\buem\b/i, "uem"],
    [/\bacademia militar\b/i, "academia-militar"],
    [/\biscisa\b/i, "iscisa"],
    [/\bes\b/i, "es"],
    [/\bup\b/i, "up"]
];

const posterFor = (group) => {
    const university = `${group.shortName || ""} ${group.universityName || ""}`;
    const match = POSTER_UNIVERSITIES.find(([pattern]) =>
        pattern.test(university)
    );

    if (!match) return "";

    const slug = POSTER_SLUGS[normalizeKey(baseDiscipline(group.discipline))];

    return slug ? `/publicidade/${match[1]}-${slug}.jpg` : "";
};

// Uma combinação universidade + disciplina pode ainda não ter cartaz
// (por exemplo UP com Matemática). Nesse caso escondemos a imagem,
// em vez de deixar o ícone de imagem quebrada no topo do cartão.
const hidePoster = (event) => {
    event.target.style.display = "none";
};

// =====================================================
// PAGAMENTO (taxa única — M-Pesa ou e-Mola)
// =====================================================

const paying = ref(false);
const paymentError = ref("");
const payment = ref(null);
const waiting = ref(false);
const countdown = ref(0);
const payerPhone = ref("");
const provider = ref("mpesa");
// e-Mola: pagamento por código de comerciante + comprovativo,
// validado manualmente pelo admin em /subscriptions.
const proofReference = ref("");
const emolaMerchantCode = ref("");

const isManualProvider = computed(() => provider.value === "emola");

let countdownTimer = null;
let pollingTimer = null;

const hasAccess = computed(() => Boolean(panel.value?.has_access));

// O acesso venceu (pagou antes, mas os 15 dias terminaram).
const accessExpired = computed(() => panel.value?.status === "expired");

const daysLeft = computed(() => {
    const value = panel.value?.access?.days_left;
    return value === null || value === undefined ? null : Number(value);
});

const expiryLabel = computed(() => {
    const iso = panel.value?.access?.expires_at;
    if (!iso) return "";
    return new Date(iso).toLocaleDateString("pt-MZ", {
        day: "2-digit",
        month: "long",
        year: "numeric"
    });
});

const price = computed(() => Number(panel.value?.amount || 170));

const priceLabel = computed(() => `${price.value.toLocaleString("pt-MZ", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
})} MT`);

const providerLabel = computed(() => (provider.value === "emola" ? "e-Mola" : "M-Pesa"));

const waitingProgress = computed(() => {
    const total = Number(payment.value?.confirm_after_seconds || 5);
    const remaining = Number(countdown.value || 0);
    return Math.min(100, Math.max(0, ((total - remaining) / total) * 100));
});

const currentPhone = computed(() => String(panel.value?.access?.payer_phone || ""));

// =====================================================
// LISTA
// =====================================================

const subjects = computed(() => {
    const map = new Map();

    for (const exam of exams.value) {
        const subject = exam.subject;

        if (!subject?.id) continue;

        const entry = map.get(subject.id) || {
            id: subject.id,
            name: subject.name,
            count: 0
        };

        entry.count += 1;
        map.set(subject.id, entry);
    }

    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, "pt"));
});

const filteredExams = computed(() => {
    const term = search.value.trim().toLowerCase();

    return exams.value.filter((exam) => {
        const matchesSubject = !subjectFilter.value ||
            Number(exam.subject_id) === Number(subjectFilter.value);

        const matchesUniversity = !universityFilter.value ||
            Number(exam.university_id || exam.university?.id) === Number(universityFilter.value);

        const matchesTerm = !term ||
            `${exam.title} ${exam.year} ${exam.subject?.name || ""} ${exam.university?.short_name || exam.university?.name || ""}`
                .toLowerCase()
                .includes(term);

        return matchesSubject && matchesUniversity && matchesTerm;
    });
});

const answeredExams = computed(() => exams.value.filter((exam) => exam.answers_count > 0).length);

// Disciplinas com variantes ("Português-I", "Matemática-II")
// pertencem à mesma disciplina; o sufixo fica visível na
// linha de cada exame.
const baseDiscipline = (name) =>
    String(name || "Exame")
        .replace(/\s*[-–]\s*(I|II|III|IV|V|VI)$/i, "")
        .trim() || "Exame";

// Agrupamento por disciplina + universidade: um cartão
// por par (ex.: "Português UEM"), com todos os anos
// dessa disciplina lá dentro.
const disciplineGroups = computed(() => {
    const map = new Map();

    for (const exam of filteredExams.value) {
        const university = exam.university || {};
        const subject = exam.subject || {};
        const discipline = baseDiscipline(subject.name);
        const key = `${university.id || 0}-${discipline.toLowerCase()}`;

        const entry = map.get(key) || {
            key,
            universityId: university.id || null,
            universityName: university.name || "Outras universidades",
            shortName: university.short_name || "",
            discipline,
            exams: [],
            answers: 0
        };

        entry.exams.push(exam);
        entry.answers += Number(exam.answers_count || 0);
        map.set(key, entry);
    }

    return [...map.values()]
        .map((group) => {
            const years = [...new Set(
                group.exams.map((exam) => Number(exam.year)).filter(Boolean)
            )].sort((a, b) => b - a);

            return {
                ...group,
                label: [group.discipline, group.shortName].filter(Boolean).join(" "),
                yearsLabel: years.length
                    ? (years.length > 1
                        ? `${years[years.length - 1]}–${years[0]}`
                        : String(years[0]))
                    : "",
                exams: [...group.exams].sort((a, b) =>
                    Number(b.year || 0) - Number(a.year || 0) ||
                    String(a.title || "").localeCompare(String(b.title || ""), "pt")
                )
            };
        })
        .sort((a, b) =>
            a.universityName.localeCompare(b.universityName, "pt") ||
            a.discipline.localeCompare(b.discipline, "pt")
        );
});

const load = async (silent = false) => {
    if (!silent) loading.value = true;

    error.value = "";

    try {
        const [panelsResponse, examsResponse, unlocksResponse, frequentResponse] = await Promise.all([
            api.get("/panels/me"),
            api.get("/exams/solved"),
            api.get("/download-unlocks/my").catch(() => ({ data: { unlocks: [], access: [] } })),
            api.get("/frequent-packs").catch(() => ({ data: { packs: [] } }))
        ]);

        frequentPacks.value = frequentResponse.data?.packs || [];

        unlocks.value = unlocksResponse.data?.unlocks || [];
        unlockAccess.value = unlocksResponse.data?.access || [];

        panel.value = (panelsResponse.data.panels || [])
            .find((item) => item.key === "solved_exams") || null;

        simulated.value = Boolean(panelsResponse.data.simulated);
        emolaMerchantCode.value = panelsResponse.data.emola_merchant_code || "";
        exams.value = examsResponse.data.exams || [];

        if (!payerPhone.value) {
            const digits = String(authStore.client?.phone || "").replace(/\D/g, "");
            payerPhone.value = digits.startsWith("258")
                ? digits.slice(3)
                : digits.startsWith("0")
                    ? digits.slice(1)
                    : digits;
        }
    } catch (err) {
        error.value = err.response?.data?.message || "Não foi possível carregar os exames resolvidos.";
    } finally {
        if (!silent) loading.value = false;
    }
};

// =====================================================
// DOWNLOAD
//
// Cada disciplina é descarregada de uma vez (ZIP). O
// pedido vai à API com o token do aluno e o servidor
// confirma o acesso antes de enviar o ficheiro. Sem
// pagamento confirmado a API responde 403.
// =====================================================

const fileSlug = (exam) =>
    String(exam?.title || `exame-${exam?.id}`)
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-zA-Z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .toLowerCase();

// "Descarregar tudo": o servidor junta os PDFs da
// disciplina num único ZIP (o acesso é o mesmo).
const bundlingKey = ref(null);

const downloadBundle = async (group) => {
    if (!hasAccess.value) {
        error.value = "Confirme o pagamento para descarregar os exames resolvidos.";
        return;
    }

    const examIds = group.exams.map((exam) => exam.id);

    if (!examIds.length) {
        error.value = "Este grupo não tem um pacote disponível.";
        return;
    }

    bundlingKey.value = group.key;
    error.value = "";

    try {
        const response = await api.get("/exams/solved/bundle", {
            params: { exam_ids: examIds.join(",") },
            responseType: "blob"
        });

        const url = URL.createObjectURL(
            new Blob([response.data], { type: "application/zip" })
        );

        const link = document.createElement("a");
        link.href = url;
        link.download = `${fileSlug({ title: group.label })}.zip`;
        document.body.appendChild(link);
        link.click();
        link.remove();

        window.setTimeout(() => URL.revokeObjectURL(url), 5000);

    } catch (err) {
        if (err.response?.status === 403) {
            await load(true);
            error.value = "O acesso não está activo. Confirme o pagamento para continuar.";
        } else {
            error.value = err.response?.data?.message || "Não foi possível preparar o pacote de exames.";
        }
    } finally {
        bundlingKey.value = null;
    }
};

// =====================================================
// PAGAMENTO
// =====================================================

const clearPaymentTimers = () => {
    if (countdownTimer) window.clearInterval(countdownTimer);
    if (pollingTimer) window.clearInterval(pollingTimer);
    countdownTimer = null;
    pollingTimer = null;
};

const beginCountdown = (seconds) => {
    if (countdownTimer) window.clearInterval(countdownTimer);

    countdown.value = Math.max(1, Number(seconds) || 1);

    countdownTimer = window.setInterval(() => {
        countdown.value -= 1;

        if (countdown.value <= 0) {
            window.clearInterval(countdownTimer);
            countdownTimer = null;
            confirmPayment();
        }
    }, 1000);
};

const startPolling = () => {
    if (pollingTimer) window.clearInterval(pollingTimer);

    pollingTimer = window.setInterval(async () => {
        try {
            const response = await api.get("/panels/me");
            const current = (response.data.panels || [])
                .find((item) => item.key === "solved_exams");

            if (current?.has_access) {
                panel.value = current;
                clearPaymentTimers();
                waiting.value = false;
                success.value = "Pagamento confirmado. Os exames resolvidos estão desbloqueados.";
            }
        } catch {
            // A acompanhar; uma falha isolada não pára o pagamento.
        }
    }, 5000);
};

const pay = async () => {
    paymentError.value = "";
    success.value = "";

    const digits = String(payerPhone.value).replace(/\D/g, "");

    if (digits.length < 9) {
        paymentError.value = "Introduza um número de telemóvel válido com 9 dígitos.";
        return;
    }

    if (provider.value === "emola" && !proofReference.value.trim()) {
        paymentError.value = "Indique o código do comprovativo e-Mola depois de pagar.";
        return;
    }

    paying.value = true;

    try {
        const response = await api.post("/panels/solved_exams/payments", {
            payer_phone: digits,
            provider: provider.value,
            proof_reference: proofReference.value.trim() || null
        });

        payment.value = response.data;
        waiting.value = true;

        if (response.data.simulated === false) {
            countdown.value = 0;
            startPolling();
        } else {
            beginCountdown(response.data.confirm_after_seconds || 5);
        }
    } catch (err) {
        paymentError.value = err.response?.data?.message || "Não foi possível iniciar o pagamento.";
    } finally {
        paying.value = false;
    }
};

const confirmPayment = async () => {
    const reference = payment.value?.access?.reference;

    if (!reference) return;

    try {
        await api.post(`/panels/solved_exams/payments/${reference}/confirm`);

        waiting.value = false;
        clearPaymentTimers();
        success.value = "Pagamento confirmado. Os exames resolvidos estão desbloqueados.";
        await load(true);
    } catch (err) {
        const wait = Number(err.response?.data?.wait_seconds || 0);

        if (wait > 0) {
            beginCountdown(wait + 1);
            return;
        }

        waiting.value = false;
        paymentError.value = err.response?.data?.message ||
            "A confirmação ainda não chegou. O acesso abre assim que o pagamento for validado.";
    }
};

const checkStatus = async () => {
    if (!waiting.value) return;

    try {
        const response = await api.get("/panels/me");
        const current = (response.data.panels || [])
            .find((item) => item.key === "solved_exams");

        if (current?.has_access) {
            panel.value = current;
            waiting.value = false;
            clearPaymentTimers();
            success.value = "Pagamento confirmado. Os exames resolvidos estão desbloqueados.";
        }
    } catch {
        // Silencioso: o botão pode ser repetido.
    }
};

onMounted(async () => {
    await load();

    if (panel.value && !panel.value.has_access && panel.value.access?.status === "pending") {
        // Já existe um pedido à espera de confirmação.
        payerPhone.value = String(panel.value.access.payer_phone || "").replace(/^258/, "");
    }
});

onBeforeUnmount(clearPaymentTimers);
</script>

<template>
    <div class="solved-page">
        <ClientHeader />

        <div class="dashboard-layout">
            <ClientSidebar active="solved" />

            <main class="solved-content">
                <section class="page-hero">
                    <div>
                        <span class="hero-label">EXAMES RESOLVIDOS</span>
                        <h1>As respostas de que precisa para perceber o exame</h1>
                        <p>
                            Cadernos dos exames de admissão com a correcção completa.
                            Pague uma única vez e descarregue quantas vezes quiser.
                        </p>
                    </div>
                    <span class="hero-icon"><i class="bi bi-file-earmark-check-fill"></i></span>
                </section>

                <div v-if="error" class="alert alert-danger d-flex align-items-center justify-content-between gap-2">
                    <span><i class="bi bi-exclamation-triangle me-2"></i>{{ error }}</span>
                    <button type="button" class="btn btn-sm btn-outline-danger" @click="load">Tentar novamente</button>
                </div>

                <div v-if="success" class="alert alert-success d-flex align-items-center gap-2">
                    <i class="bi bi-check-circle-fill"></i>
                    {{ success }}
                </div>

                <div v-if="loading" class="loading-state">
                    <span class="spinner-border text-primary"></span>
                    <p>A carregar exames resolvidos...</p>
                </div>

                <template v-else>
                    <section class="stats-grid">
                        <article class="stat-card">
                            <span class="stat-icon blue"><i class="bi bi-file-earmark-text"></i></span>
                            <div><strong>{{ exams.length }}</strong><small>Exames com correcção</small></div>
                        </article>
                        <article class="stat-card">
                            <span class="stat-icon teal"><i class="bi bi-check2-square"></i></span>
                            <div><strong>{{ answeredExams }}</strong><small>Com respostas validadas</small></div>
                        </article>
                        <article class="stat-card">
                            <span class="stat-icon green"><i class="bi bi-book"></i></span>
                            <div><strong>{{ subjects.length }}</strong><small>Disciplinas</small></div>
                        </article>
                        <article class="stat-card" :class="{ unlocked: hasAccess }">
                            <span class="stat-icon amber"><i class="bi" :class="hasAccess ? 'bi-unlock-fill' : 'bi-lock-fill'"></i></span>
                            <div>
                                <strong>{{ hasAccess ? "Activo" : priceLabel }}</strong>
                                <small v-if="hasAccess">
                                    {{ daysLeft !== null ? `${daysLeft} dia(s) restantes` : "Acesso permanente" }}
                                </small>
                                <small v-else>15 dias de acesso</small>
                            </div>
                        </article>
                    </section>

                    <!-- ============================ -->
                    <!-- PAYWALL                      -->
                    <!-- ============================ -->
                    <section v-if="!hasAccess" class="paywall">
                        <div class="paywall-copy">
                            <span class="paywall-label"><i class="bi bi-lock-fill me-1"></i>CONTEÚDO BLOQUEADO</span>
                            <h2>{{ accessExpired ? "Renove o acesso aos exames resolvidos" : "Desbloqueie os exames resolvidos" }}</h2>
                            <p v-if="accessExpired">
                                O seu acesso de 15 dias terminou. Renove por
                                <strong>{{ priceLabel }}</strong> para voltar a descarregar os exames resolvidos.
                            </p>
                            <p v-else>
                                <strong>{{ priceLabel }}</strong> abrem o painel completo por 15 dias.
                                Durante esse período pode descarregar todos os exames publicados, sem limite de downloads.
                            </p>

                            <ul class="paywall-benefits">
                                <li><i class="bi bi-check-circle-fill"></i> PDF de cada exame com a correcção</li>
                                <li><i class="bi bi-check-circle-fill"></i> Downloads ilimitados durante 15 dias</li>
                                <li><i class="bi bi-check-circle-fill"></i> Pague com M-Pesa ou e-Mola</li>
                            </ul>
                        </div>

                        <div class="paywall-card">
                            <div class="paywall-price">
                                <small>Acesso por 15 dias</small>
                                <strong>{{ priceLabel }}</strong>
                                <span>Todos os exames resolvidos, downloads ilimitados</span>
                            </div>

                            <div v-if="paymentError" class="alert alert-danger py-2 small">{{ paymentError }}</div>

                            <!-- ESCOLHA DA CARTEIRA -->
                            <div class="wallet-grid">
                                <button
                                    type="button"
                                    class="wallet-option"
                                    :class="{ active: provider === 'mpesa' }"
                                    :disabled="waiting || paying"
                                    @click="provider = 'mpesa'"
                                >
                                    <span class="wallet-logo mpesa">M</span>
                                    <span><strong>M-Pesa</strong><small>Confirme o pedido no telemóvel</small></span>
                                    <i class="bi" :class="provider === 'mpesa' ? 'bi-check-circle-fill' : 'bi-circle'"></i>
                                </button>
                                <button
                                    type="button"
                                    class="wallet-option"
                                    :class="{ active: provider === 'emola' }"
                                    :disabled="waiting || paying"
                                    @click="provider = 'emola'"
                                >
                                    <span class="wallet-logo emola">e</span>
                                    <span><strong>e-Mola</strong><small>Código de comerciante + comprovativo</small></span>
                                    <i class="bi" :class="provider === 'emola' ? 'bi-check-circle-fill' : 'bi-circle'"></i>
                                </button>
                            </div>

                            <div class="phone-field">
                                <label for="solved-phone">Número {{ providerLabel }}</label>
                                <div class="input-group">
                                    <span class="input-group-text">+258</span>
                                    <input
                                        id="solved-phone"
                                        v-model="payerPhone"
                                        class="form-control"
                                        type="tel"
                                        inputmode="numeric"
                                        maxlength="16"
                                        placeholder="84 123 4567"
                                        :disabled="waiting || paying"
                                    >
                                </div>
                            </div>

                            <div v-if="isManualProvider" class="simulation-note">
                                <i class="bi bi-shop"></i>
                                <span>
                                    Pague por e-Mola para o código de comerciante
                                    <strong>{{ emolaMerchantCode || "indicado pela equipa" }}</strong>
                                    e introduza abaixo o código do comprovativo. O acesso abre depois da validação manual.
                                </span>
                            </div>

                            <div v-if="isManualProvider" class="phone-field">
                                <label for="solved-proof">Código do comprovativo e-Mola</label>
                                <input
                                    id="solved-proof"
                                    v-model="proofReference"
                                    class="form-control"
                                    type="text"
                                    maxlength="150"
                                    placeholder="Ex.: 8A1B2C3D4E"
                                    :disabled="waiting || paying"
                                >
                            </div>

                            <div v-if="simulated && !isManualProvider" class="simulation-note">
                                <i class="bi bi-info-circle"></i>
                                <span>
                                    <strong>Modo de teste.</strong>
                                    A API de pagamento real ainda não está ligada: o pedido é simulado e o acesso
                                    abre automaticamente após alguns segundos.
                                </span>
                            </div>

                            <!-- A AGUARDAR CONFIRMAÇÃO -->
                            <div v-if="waiting" class="waiting-box">
                                <div class="waiting-head">
                                    <span class="waiting-icon"><i class="bi bi-phone-vibrate"></i></span>
                                    <div>
                                        <strong>A aguardar confirmação</strong>
                                        <small>{{ payment?.access?.payer_phone }}</small>
                                    </div>
                                </div>

                                <p class="waiting-message">{{ payment?.message }}</p>

                                <div v-if="simulated && !isManualProvider" class="waiting-progress">
                                    <span :style="{ width: `${waitingProgress}%` }"></span>
                                </div>

                                <div class="waiting-foot">
                                    <small>Referência: {{ payment?.access?.reference }}</small>
                                    <button
                                        type="button"
                                        class="btn btn-sm btn-outline-primary"
                                        :disabled="simulated && !isManualProvider && countdown > 0"
                                        @click="simulated && !isManualProvider ? confirmPayment() : checkStatus()"
                                    >
                                        {{ simulated && !isManualProvider ? `Já confirmei (${Math.max(countdown, 0)}s)` : "Verificar estado" }}
                                    </button>
                                </div>
                            </div>

                            <!-- BOTÃO DE PAGAMENTO -->
                            <button
                                v-else
                                type="button"
                                class="pay-button"
                                :class="provider"
                                :disabled="paying"
                                @click="pay"
                            >
                                <span v-if="paying" class="spinner-border spinner-border-sm me-2"></span>
                                <i v-else class="bi bi-lock-fill me-2"></i>
                                {{ accessExpired ? "Renovar por" : "Pagar" }} {{ priceLabel }} com {{ providerLabel }}
                            </button>

                            <p class="secure-note">
                                <i class="bi bi-shield-lock"></i>
                                O acesso só é liberado depois de o pagamento ser confirmado.
                                Nunca introduza o seu PIN nesta página.
                            </p>
                        </div>
                    </section>

                    <!-- ============================ -->
                    <!-- ACESSO ACTIVO                 -->
                    <!-- ============================ -->
                    <section v-else class="unlocked-bar">
                        <span class="unlocked-icon"><i class="bi bi-unlock-fill"></i></span>
                        <div>
                            <strong>Acesso activo</strong>
                            <small v-if="expiryLabel">
                                Pagamento confirmado<template v-if="currentPhone"> · {{ currentPhone }}</template>.
                                Acesso válido até {{ expiryLabel }}<template v-if="daysLeft !== null"> · {{ daysLeft }} dia(s) restantes</template>.
                            </small>
                            <small v-else>
                                Pagamento confirmado<template v-if="currentPhone"> · {{ currentPhone }}</template>.
                                Descarregue os exames resolvidos abaixo.
                            </small>
                        </div>
                    </section>

                    <!-- ============================ -->
                    <!-- CATÁLOGO                      -->
                    <!-- ============================ -->
                    <section class="catalogue">
                        <div class="catalogue-head">
                            <div>
                                <span>CATÁLOGO</span>
                                <h2>Exames resolvidos por disciplina</h2>
                            </div>
                            <span class="count-badge">{{ disciplineGroups.length }}</span>
                        </div>

                        <div v-if="universities.length" class="university-chips">
                            <button
                                type="button"
                                class="university-chip"
                                :class="{ active: !universityFilter }"
                                @click="universityFilter = ''"
                            >Todas</button>
                            <button
                                v-for="university in universities"
                                :key="university.id"
                                type="button"
                                class="university-chip"
                                :class="{ active: Number(universityFilter) === Number(university.id) }"
                                :title="university.fullName"
                                @click="universityFilter = String(university.id)"
                            >{{ university.name }} <span>{{ university.count }}</span></button>
                        </div>

                        <div class="filters">
                            <div class="search-field">
                                <i class="bi bi-search"></i>
                                <input v-model="search" type="search" placeholder="Procurar exame, disciplina, universidade ou ano...">
                            </div>
                            <select v-model="subjectFilter" class="form-select">
                                <option value="">Todas as disciplinas</option>
                                <option v-for="subject in subjects" :key="subject.id" :value="subject.id">
                                    {{ subject.name }} ({{ subject.count }})
                                </option>
                            </select>
                        </div>

                        <div v-if="!filteredExams.length" class="empty-state">
                            <i class="bi bi-inbox"></i>
                            <h3>Nenhum exame encontrado</h3>
                            <p v-if="!exams.length">Ainda não existem exames resolvidos publicados. Volte em breve.</p>
                            <p v-else>Experimente limpar a pesquisa ou escolher outra disciplina.</p>
                        </div>

                        <div v-else class="discipline-grid">
                            <article
                                v-for="group in disciplineGroups"
                                :key="group.key"
                                class="discipline-card"
                                :class="{ locked: !hasAccess }"
                            >
                                <img
                                    v-if="posterFor(group)"
                                    class="discipline-poster"
                                    :src="posterFor(group)"
                                    :alt="`Publicidade ${group.label}`"
                                    loading="lazy"
                                    @error="hidePoster"
                                >
                                <header class="discipline-head">
                                    <div class="discipline-title">
                                        <h3>{{ group.label }}</h3>
                                        <small>
                                            <span><i class="bi bi-buildings"></i>{{ group.universityName }}</span>
                                            <span v-if="group.yearsLabel"><i class="bi bi-calendar3"></i>{{ group.yearsLabel }}</span>
                                            <span><i class="bi bi-journal-text"></i>Exames Resolvidos perguntas e respostas</span>
                                        </small>
                                    </div>

                                    <button
                                        v-if="hasAccess && unlockFor(group)"
                                        type="button"
                                        class="bundle-action"
                                        :disabled="bundlingKey === group.key"
                                        @click="downloadBundle(group)"
                                    >
                                        <span v-if="bundlingKey === group.key" class="spinner-border spinner-border-sm me-2"></span>
                                        <i v-else class="bi bi-download me-2"></i>
                                        {{ bundlingKey === group.key ? "A preparar..." : "Descarregar tudo" }}
                                    </button>

                                    <button
                                        v-else-if="hasAccess"
                                        type="button"
                                        class="unlock-action"
                                        :disabled="Boolean(pendingUnlockFor(group))"
                                        @click="openUnlock(group)"
                                    >
                                        <i class="bi bi-unlock me-2"></i>
                                        {{ pendingUnlockFor(group) ? "Aguarda validação" : `Desbloquear ${UNLOCK_PRICE} MT` }}
                                    </button>

                                    <span v-else class="discipline-lock">
                                        <i class="bi bi-lock-fill"></i>
                                        Bloqueado
                                    </span>
                                </header>

                                <p v-if="hasAccess && unlockFor(group)" class="unlock-note">
                                    <i class="bi bi-check-circle-fill"></i>
                                    Desbloqueado até {{ unlockExpiry(group) || "ao fim da subscrição" }}.
                                </p>

                                <p v-else-if="hasAccess && pendingUnlockFor(group)" class="unlock-note pending">
                                    <i class="bi bi-hourglass-split"></i>
                                    Pedido {{ pendingUnlockFor(group).reference }} · {{ pendingUnlockFor(group).amount }} MT.
                                    Aguarda validação do administrador.
                                </p>

                                <div v-if="hasAccess && unlockGroup === group.key" class="unlock-form">
                                    <p>
                                        Pagamento único de <strong>{{ UNLOCK_PRICE }} MT</strong> para desbloquear
                                        <strong>{{ group.label }}</strong>. Depois da validação do admin, o download
                                        fica aberto até ao fim da sua subscrição.
                                    </p>
                                    <div class="unlock-fields">
                                        <select v-model="unlockProvider" class="form-select form-select-sm">
                                            <option value="mpesa">M-Pesa</option>
                                            <option value="emola">e-Mola</option>
                                        </select>
                                        <input
                                            v-model="unlockPhone"
                                            type="tel"
                                            class="form-control form-control-sm"
                                            placeholder="Número de telemóvel"
                                            inputmode="numeric"
                                        >
                                        <button
                                            type="button"
                                            class="btn btn-sm btn-primary"
                                            :disabled="unlockBusy"
                                            @click="sendUnlockRequest(group)"
                                        >
                                            <span v-if="unlockBusy" class="spinner-border spinner-border-sm me-2"></span>
                                            Pedir desbloqueio
                                        </button>
                                    </div>
                                    <small v-if="unlockError" class="text-danger">{{ unlockError }}</small>
                                </div>
                            </article>
                        </div>
                    </section>

                    <!-- ============================ -->
                    <!-- EXAMES SIMULADOS (35 MT)      -->
                    <!-- ============================ -->
                    <section v-if="frequentPacks.length" class="catalogue frequent-catalogue">
                        <div class="catalogue-head">
                            <div>
                                <span>EXAMES SIMULADOS</span>
                                <h2>Exames simulados</h2>
                            </div>
                            <span class="count-badge">{{ frequentPacks.length }}</span>
                        </div>

                        <div v-if="frequentError" class="alert alert-danger py-2 small">
                            {{ frequentError }}
                        </div>

                        <div class="discipline-grid">
                            <article
                                v-for="pack in frequentPacks"
                                :key="pack.key"
                                class="discipline-card"
                                :class="{ locked: !frequentAccessFor(pack) }"
                            >
                                <img
                                    class="discipline-poster"
                                    src="/publicidade/simulados.jpg"
                                    alt="Exames simulados Admissão MZ"
                                    loading="lazy"
                                    @error="hidePoster"
                                >
                                <header class="discipline-head">
                                    <div class="discipline-title">
                                        <h3>{{ pack.label }}</h3>
                                        <small>
                                            <span>
                                                <i class="bi bi-file-earmark-zip"></i>
                                                {{ pack.files_count }} ficheiros · ZIP
                                            </span>
                                            <span>
                                                <i class="bi bi-tag"></i>
                                                {{ FREQUENT_PRICE }} MT
                                            </span>
                                        </small>
                                    </div>

                                    <button
                                        v-if="frequentAccessFor(pack)"
                                        type="button"
                                        class="bundle-action"
                                        :disabled="frequentBusy === pack.key"
                                        @click="downloadFrequent(pack)"
                                    >
                                        <span v-if="frequentBusy === pack.key" class="spinner-border spinner-border-sm me-2"></span>
                                        <i v-else class="bi bi-download me-2"></i>
                                        {{ frequentBusy === pack.key ? "A preparar..." : "Descarregar ZIP" }}
                                    </button>

                                    <button
                                        v-else
                                        type="button"
                                        class="unlock-action"
                                        :disabled="Boolean(frequentPendingFor(pack))"
                                        @click="openFrequentUnlock(pack)"
                                    >
                                        <i class="bi bi-unlock me-2"></i>
                                        {{ frequentPendingFor(pack)
                                            ? "Aguarda validação"
                                            : `Desbloquear ${FREQUENT_PRICE} MT` }}
                                    </button>
                                </header>

                                <p class="frequent-description">{{ pack.description }}</p>

                                <p v-if="frequentAccessFor(pack)" class="unlock-note">
                                    <i class="bi bi-check-circle-fill"></i>
                                    Desbloqueado. Pode descarregar o ZIP completo.
                                </p>

                                <p v-else-if="frequentPendingFor(pack)" class="unlock-note pending">
                                    <i class="bi bi-hourglass-split"></i>
                                    Pedido {{ frequentPendingFor(pack).reference }} ·
                                    {{ frequentPendingFor(pack).amount }} MT.
                                    Aguarda validação do administrador.
                                </p>

                                <div v-if="frequentUnlock === pack.key" class="unlock-form">
                                    <p>
                                        Pagamento único de <strong>{{ FREQUENT_PRICE }} MT</strong> para desbloquear
                                        <strong>{{ pack.label }}</strong>. Depois da validação do admin, o download
                                        fica aberto até ao fim da sua subscrição.
                                    </p>
                                    <div class="unlock-fields">
                                        <select v-model="unlockProvider" class="form-select form-select-sm">
                                            <option value="mpesa">M-Pesa</option>
                                            <option value="emola">e-Mola</option>
                                        </select>
                                        <input
                                            v-model="unlockPhone"
                                            type="tel"
                                            class="form-control form-control-sm"
                                            placeholder="Número de telemóvel"
                                            inputmode="numeric"
                                        >
                                        <button
                                            type="button"
                                            class="btn btn-sm btn-primary"
                                            :disabled="unlockBusy"
                                            @click="requestFrequent(pack)"
                                        >
                                            <span v-if="unlockBusy" class="spinner-border spinner-border-sm me-2"></span>
                                            Pedir desbloqueio
                                        </button>
                                    </div>
                                </div>
                            </article>
                        </div>
                    </section>
                </template>
            </main>
        </div>
    </div>
</template>

<style scoped>
.solved-page { min-height: 100vh; background: #f3f8fb; color: #1f2937; }
.dashboard-layout { display: flex; align-items: flex-start; }
.solved-content { flex: 1; min-width: 0; padding: 22px 24px 48px; }

.page-hero {
    display: flex; align-items: center; justify-content: space-between; gap: 20px;
    padding: 26px 28px; margin-bottom: 18px; border-radius: 18px; color: #fff;
    background: radial-gradient(circle at 88% 20%, rgba(49,156,142,.5), transparent 45%),
        linear-gradient(120deg, #173653, #2d607e);
    box-shadow: 0 16px 34px rgba(23, 54, 83, .16);
}
.hero-label { font-size: .66rem; font-weight: 800; letter-spacing: 1.4px; color: #8fd8cf; }
.page-hero h1 { margin: 6px 0; font-size: clamp(1.4rem, 2.4vw, 1.9rem); font-weight: 800; line-height: 1.25; }
.page-hero p { max-width: 640px; margin: 0; color: #d8e7f1; font-size: .86rem; line-height: 1.6; }
.hero-icon { display: grid; width: 68px; height: 68px; flex: 0 0 auto; place-items: center; border-radius: 20px; background: rgba(255,255,255,.14); font-size: 1.8rem; }

.stats-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; margin-bottom: 16px; }
.stat-card { display: flex; align-items: center; gap: 11px; padding: 13px 15px; border: 1px solid #e6edf2; border-radius: 13px; background: #fff; }
.stat-card.unlocked { border-color: #bfe3d9; background: #f4fcf9; }
.stat-icon { display: grid; width: 38px; height: 38px; flex: 0 0 auto; place-items: center; border-radius: 10px; font-size: .95rem; }
.stat-icon.blue { color: #2d607e; background: #eaf4f8; }
.stat-icon.teal { color: #1d7d72; background: #e8f7f4; }
.stat-icon.green { color: #198754; background: #e9f8ef; }
.stat-icon.amber { color: #b7791f; background: #fdf6e7; }
.stat-card strong { display: block; color: #173653; font-size: 1.1rem; font-weight: 800; line-height: 1.15; }
.stat-card small { color: #7a8f9f; font-size: .66rem; font-weight: 650; }

.paywall { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 420px); gap: 18px; margin-bottom: 20px; }
.paywall-copy { padding: 24px 26px; border: 1px solid #e6edf2; border-radius: 16px; background: #fff; }
.paywall-label { display: inline-block; margin-bottom: 8px; color: #b7791f; font-size: .62rem; font-weight: 800; letter-spacing: 1.1px; }
.paywall-copy h2 { margin: 0 0 8px; color: #173653; font-size: 1.22rem; font-weight: 800; }
.paywall-copy p { margin: 0 0 14px; color: #5b7285; font-size: .84rem; line-height: 1.65; }
.paywall-benefits { display: flex; flex-direction: column; gap: 8px; margin: 0; padding: 0; list-style: none; }
.paywall-benefits li { display: flex; gap: 8px; align-items: flex-start; color: #46627a; font-size: .8rem; }
.paywall-benefits i { margin-top: 2px; color: #319c8e; }

.paywall-card { padding: 20px 22px; border: 1px solid #e6edf2; border-radius: 16px; background: #fff; box-shadow: 0 12px 30px rgba(23,54,83,.06); }
.paywall-price { display: flex; flex-direction: column; margin-bottom: 16px; padding-bottom: 14px; border-bottom: 1px solid #eef3f7; }
.paywall-price small { color: #8a9dae; font-size: .62rem; font-weight: 800; letter-spacing: 1px; text-transform: uppercase; }
.paywall-price strong { color: #173653; font-size: 1.85rem; font-weight: 800; line-height: 1.2; }
.paywall-price span { color: #7a8f9f; font-size: .72rem; }

.wallet-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 14px; }
.wallet-option {
    display: flex; align-items: center; gap: 9px; padding: 10px 11px; border: 1px solid #e4eaf1;
    border-radius: 11px; background: #f8fafc; text-align: left; transition: .15s ease;
}
.wallet-option.active { border-color: #bdd8e5; background: #f1f7fa; box-shadow: 0 0 0 3px rgba(49,156,142,.08); }
.wallet-option:disabled { opacity: .65; }
.wallet-logo { display: grid; width: 32px; height: 32px; flex: 0 0 auto; place-items: center; border-radius: 9px; color: #fff; font-size: .95rem; font-weight: 900; }
.wallet-logo.mpesa { background: #e32227; }
.wallet-logo.emola { background: #ec8a19; }
.wallet-option strong, .wallet-option small { display: block; }
.wallet-option strong { color: #29445d; font-size: .78rem; font-weight: 750; }
.wallet-option small { color: #8a9dae; font-size: .62rem; }
.wallet-option i { margin-left: auto; color: #8a9dae; font-size: .8rem; }
.wallet-option.active i { color: #319c8e; }

.phone-field { margin-bottom: 14px; }
.phone-field label { display: block; margin-bottom: 5px; color: #3c5669; font-size: .72rem; font-weight: 700; }
.phone-field .form-control, .phone-field .input-group-text { min-height: 40px; border-color: #dbe5ec; font-size: .82rem; }

.simulation-note { display: flex; gap: 8px; align-items: flex-start; margin-bottom: 13px; padding: 10px 12px; border: 1px solid #f3dfb5; border-radius: 10px; color: #7a5a1a; background: #fffaf0; font-size: .72rem; line-height: 1.5; }

.pay-button { display: flex; width: 100%; align-items: center; justify-content: center; padding: 11px 16px; border: 0; border-radius: 11px; color: #fff; font-size: .86rem; font-weight: 750; }
.pay-button.mpesa { background: #e32227; }
.pay-button.emola { background: #ec8a19; }
.pay-button:disabled { opacity: .7; }

.waiting-box { padding: 13px 14px; border: 1px solid #dbe9f2; border-radius: 12px; background: #f5fbfe; }
.waiting-head { display: flex; align-items: center; gap: 10px; }
.waiting-icon { display: grid; width: 36px; height: 36px; place-items: center; border-radius: 10px; color: #2d607e; background: #e6f2f9; font-size: 1rem; }
.waiting-head strong, .waiting-head small { display: block; }
.waiting-head strong { color: #29445d; font-size: .82rem; }
.waiting-head small { color: #7a8f9f; font-size: .68rem; }
.waiting-message { margin: 10px 0; color: #52697a; font-size: .74rem; line-height: 1.5; }
.waiting-progress { height: 6px; overflow: hidden; border-radius: 999px; background: #e4eef4; }
.waiting-progress span { display: block; height: 100%; border-radius: 999px; background: linear-gradient(90deg, #319c8e, #2d607e); transition: width 1s linear; }
.waiting-foot { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 10px; }
.waiting-foot small { color: #8a9dae; font-size: .64rem; word-break: break-all; }
.waiting-foot .btn { font-size: .7rem; font-weight: 700; }

.secure-note { margin: 12px 0 0; color: #8a9dae; font-size: .66rem; line-height: 1.5; text-align: center; }
.secure-note i { margin-right: 3px; color: #319c8e; }

.unlocked-bar { display: flex; align-items: center; gap: 12px; margin-bottom: 18px; padding: 14px 16px; border: 1px solid #bfe3d9; border-radius: 14px; background: #f4fcf9; }
.unlocked-icon { display: grid; width: 38px; height: 38px; flex: 0 0 auto; place-items: center; border-radius: 11px; color: #fff; background: #319c8e; }
.unlocked-bar strong, .unlocked-bar small { display: block; }
.unlocked-bar strong { color: #146c43; font-size: .86rem; font-weight: 800; }
.unlocked-bar small { color: #5b7285; font-size: .74rem; }

.catalogue { padding: 20px 22px; border: 1px solid #e6edf2; border-radius: 16px; background: #fff; }
.catalogue-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px; }
.catalogue-head span { color: #8a9dae; font-size: .62rem; font-weight: 800; letter-spacing: 1.2px; }
.catalogue-head h2 { margin: 3px 0 0; color: #173653; font-size: 1.08rem; font-weight: 800; }
.count-badge { display: grid; min-width: 30px; height: 30px; padding: 0 8px; place-items: center; border-radius: 999px; color: #2d607e !important; background: #eef6fa; font-size: .76rem !important; font-weight: 800; letter-spacing: 0 !important; }

.filters { display: grid; grid-template-columns: minmax(0, 1fr) 220px; gap: 10px; margin-bottom: 16px; }
.search-field { position: relative; }
.search-field i { position: absolute; top: 50%; left: 12px; color: #8a9dae; transform: translateY(-50%); }
.search-field input { width: 100%; height: 40px; padding: 0 13px 0 36px; border: 1px solid #dbe5ec; border-radius: 10px; background: #fff; font-size: .82rem; outline: none; }
.search-field input:focus { border-color: #319c8e; box-shadow: 0 0 0 3px rgba(49,156,142,.12); }
.filters .form-select { height: 40px; border-color: #dbe5ec; font-size: .78rem; }

.discipline-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(340px, 1fr)); gap: 14px; align-items: start; }
.unlock-action {
    display: inline-flex;
    align-items: center;
    padding: 7px 12px;
    border: 1px solid #2d607e;
    border-radius: 9px;
    background: transparent;
    color: #1d4a63;
    font-size: .75rem;
    font-weight: 700;
    white-space: nowrap;
}
.unlock-action:hover:not(:disabled) { background: rgba(45, 96, 126, .08); }
.unlock-action:disabled { opacity: .6; cursor: not-allowed; }

.unlock-note { margin: 0; padding: 8px 14px; font-size: .74rem; color: #167653; background: #f2fbf7; display: flex; gap: 7px; align-items: flex-start; }
.unlock-note.pending { color: #8a5a00; background: #fff8e8; }

.unlock-form { padding: 10px 14px 14px; border-top: 1px dashed #e2ecf2; background: #fafcfe; }
.unlock-form p { margin: 0 0 8px; font-size: .76rem; line-height: 1.5; color: #3d5567; }
.unlock-fields { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.unlock-fields select { max-width: 120px; }
.unlock-fields input { max-width: 180px; }

/*
 * O cartaz é vertical (900x1125). O recorte horizontal anterior
 * escondia a cara do aluno e parte da oferta. Agora a imagem é
 * menor e aparece inteira (contain), para se verem o aluno e
 * toda a informação da publicidade.
 */
.discipline-poster {
    display: block;
    width: 100%;
    height: clamp(200px, 19vw, 260px);
    object-fit: contain;
    object-position: center;
    background: #eef5f9;
    border-bottom: 1px solid #eef4f8;
}

.university-chips { display: flex; flex-wrap: wrap; gap: 8px; margin: 0 0 12px; }
.university-chip {
    padding: 6px 13px;
    border: 1px solid #cfdde7;
    border-radius: 999px;
    background: transparent;
    color: #2d607e;
    font-size: .78rem;
    font-weight: 700;
    letter-spacing: .2px;
    transition: .15s ease;
}
.university-chip span { color: #7d95a6; font-weight: 600; }
.university-chip:hover { border-color: #2d607e; background: rgba(45, 96, 126, .06); }
.university-chip.active { border-color: #2d607e; background: rgba(45, 96, 126, .12); color: #173653; }

.frequent-catalogue { margin-top: 18px; }
.frequent-description { margin: 0; padding: 0 16px 12px; font-size: .78rem; line-height: 1.55; color: #5a7285; }
.discipline-card { display: flex; flex-direction: column; border: 1px solid #e6edf2; border-radius: 14px; background: #fff; overflow: hidden; transition: .18s ease; }
.discipline-card:hover { border-color: #cfe2ec; box-shadow: 0 12px 26px rgba(23,54,83,.07); }

.discipline-head { display: flex; align-items: flex-start; gap: 10px; padding: 14px 15px; background: linear-gradient(120deg, #f6fafc, #fff); }
.discipline-title { min-width: 0; flex: 1; }
.discipline-title h3 { margin: 0; color: #173653; font-size: .94rem; font-weight: 800; line-height: 1.3; }
.discipline-title small { display: flex; flex-wrap: wrap; gap: 3px 10px; margin-top: 2px; color: #7a8f9f; font-size: .64rem; font-weight: 650; }
.discipline-title small i { margin-right: 3px; color: #8a9dae; }

.bundle-action { display: flex; flex: 0 0 auto; align-items: center; padding: 7px 11px; border: 0; border-radius: 9px; color: #fff; background: #319c8e; font-size: .72rem; font-weight: 750; white-space: nowrap; }
.bundle-action:hover:not(:disabled) { background: #27877a; }
.bundle-action:disabled { opacity: .7; }
.discipline-lock { display: flex; flex: 0 0 auto; align-items: center; gap: 5px; padding: 7px 10px; border-radius: 9px; color: #b7791f; background: #fdf6e7; font-size: .68rem; font-weight: 750; }

.empty-state, .loading-state { padding: 46px 20px; text-align: center; color: #6c8294; }
.empty-state i { font-size: 2.2rem; color: #c3d1db; }
.empty-state h3 { margin: 10px 0 4px; color: #29445d; font-size: .96rem; font-weight: 750; }
.empty-state p, .loading-state p { margin: 0; font-size: .8rem; }
.loading-state p { margin-top: 8px; }

@media (max-width: 1100px) {
    .paywall { grid-template-columns: 1fr; }
    .stats-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}

@media (max-width: 992px) {
    .solved-content { padding: 16px 16px 40px; }
}

@media (max-width: 575px) {
    .hero-icon { display: none; }
    .filters { grid-template-columns: 1fr; }
    .wallet-grid { grid-template-columns: 1fr; }
    .stats-grid { grid-template-columns: 1fr 1fr; }
    .discipline-head { flex-direction: column; align-items: stretch; }
    .bundle-action, .discipline-lock { justify-content: center; }
}
</style>
