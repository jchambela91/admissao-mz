<script setup>
import { computed, onMounted, ref } from "vue";
import api from "../../services/api.js";
import { useClientAuthStore } from "../../stores/clientAuthStore.js";
import ClientHeader from "../../components/client/ClientHeader.vue";
import ClientSidebar from "../../components/client/ClientSidebar.vue";

/*
 * Miscelâneas / perguntas frequentes.
 *
 * Mesmo circuito dos exames resolvidos: a subscrição abre a página,
 * cada pacote (disciplina + universidade) custa 35 MT e é validado
 * manualmente pelo admin antes de o download abrir. O acesso dura até
 * ao fim da subscrição do aluno.
 */

const authStore = useClientAuthStore();

const loading = ref(true);
const error = ref("");
const notice = ref("");
const packs = ref([]);
const unlocks = ref([]);
const access = ref([]);
const busyKey = ref(null);

const unlockGroup = ref(null);
const phone = ref("");
const provider = ref("mpesa");
const requestError = ref("");
const requesting = ref(false);

const PRICE = 35;

const unlockedFor = (pack) =>
    access.value.find((item) => item.group_key === pack.key) || null;

const pendingFor = (pack) =>
    unlocks.value.find(
        (item) => item.group_key === pack.key && item.status === "pending"
    ) || null;

const expiryLabel = (pack) => {
    const item = unlockedFor(pack);

    if (!item?.expires_at) return "até ao fim da subscrição";

    return new Date(item.expires_at).toLocaleDateString("pt-MZ", {
        day: "2-digit",
        month: "long",
        year: "numeric"
    });
};

const baseDiscipline = (name) =>
    String(name || "Exame")
        .replace(/\s*[-–]\s*(I|II|III|IV|V|VI)$/i, "")
        .trim() || "Exame";

const load = async (silent = false) => {
    if (!silent) loading.value = true;

    try {
        const [examsResponse, unlockResponse] = await Promise.all([
            api.get("/exams/solved"),
            api.get("/download-unlocks/my").catch(() => ({ data: { unlocks: [], access: [] } }))
        ]);

        unlocks.value = unlockResponse.data?.unlocks || [];
        access.value = unlockResponse.data?.access || [];

        // Miscelâneas = exames de prática (exam_type "practice").
        const misc = (examsResponse.data.exams || []).filter(
            (exam) => exam.exam_type === "practice"
        );

        const map = new Map();

        for (const exam of misc) {
            const university = exam.university || {};
            const discipline = baseDiscipline(exam.subject?.name);
            const key = `${university.id || 0}-${discipline.toLowerCase()}`;

            const entry = map.get(key) || {
                key,
                label: [discipline, university.short_name || university.name].filter(Boolean).join(" "),
                exams: []
            };

            entry.exams.push(exam);
            map.set(key, entry);
        }

        packs.value = [...map.values()];

        if (!phone.value) {
            const digits = String(authStore.client?.phone || "").replace(/\D/g, "");
            phone.value = digits.startsWith("258") ? digits.slice(3) : digits;
        }
    } catch (err) {
        error.value = err.response?.data?.message || "Não foi possível carregar as miscelâneas.";
    } finally {
        if (!silent) loading.value = false;
    }
};

const openRequest = (pack) => {
    unlockGroup.value = unlockGroup.value === pack.key ? null : pack.key;
    requestError.value = "";
};

const sendRequest = async (pack) => {
    requesting.value = true;
    requestError.value = "";

    try {
        const response = await api.post("/download-unlocks", {
            scope: "frequent_questions",
            group_key: pack.key,
            group_label: pack.label,
            exam_ids: pack.exams.map((exam) => exam.id),
            provider: provider.value,
            phone: phone.value
        });

        notice.value = response.data?.message || "Pedido registado.";
        unlockGroup.value = null;
        await load(true);
    } catch (err) {
        requestError.value =
            err.response?.data?.message || "Não foi possível registar o pedido.";
    } finally {
        requesting.value = false;
    }
};

const download = async (pack) => {
    busyKey.value = pack.key;
    error.value = "";

    try {
        const response = await api.get("/exams/solved/bundle", {
            params: {
                exam_ids: pack.exams.map((exam) => exam.id).join(","),
                scope: "frequent_questions"
            },
            responseType: "blob"
        });

        const url = URL.createObjectURL(new Blob([response.data], { type: "application/zip" }));
        const link = document.createElement("a");
        link.href = url;
        link.download = `${pack.key}.zip`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (err) {
        error.value =
            err.response?.status === 403
                ? "Este pacote ainda não está desbloqueado."
                : "Não foi possível preparar o pacote.";
    } finally {
        busyKey.value = null;
    }
};

onMounted(load);
</script>

<template>
    <div class="frequent-page">
        <ClientHeader />
        <div class="layout">
            <ClientSidebar active="frequent" />
            <main class="content">
                <header class="page-head">
                    <div>
                        <span class="eyebrow">MISCELÂNEAS</span>
                        <h1>Perguntas frequentes</h1>
                        <p>
                            Pacotes de questões que mais saem nos exames de admissão, por disciplina e
                            universidade. Cada pacote desbloqueia por {{ PRICE }} MT, depois da validação
                            do administrador.
                        </p>
                    </div>
                </header>

                <p v-if="notice" class="notice success">{{ notice }}</p>
                <p v-if="error" class="notice error">{{ error }}</p>

                <div v-if="loading" class="state">A carregar as miscelâneas...</div>

                <div v-else-if="!packs.length" class="state">
                    <strong>Ainda não há miscelâneas publicadas.</strong>
                    <span>Os pacotes aparecem aqui assim que forem adicionados.</span>
                </div>

                <div v-else class="grid">
                    <article v-for="pack in packs" :key="pack.key" class="card">
                        <header class="card-head">
                            <div>
                                <h2>{{ pack.label }}</h2>
                                <small>{{ pack.exams.length }} exame(s) · {{ PRICE }} MT</small>
                            </div>

                            <button
                                v-if="unlockedFor(pack)"
                                type="button"
                                class="btn-primary"
                                :disabled="busyKey === pack.key"
                                @click="download(pack)"
                            >
                                <span v-if="busyKey === pack.key" class="spinner-border spinner-border-sm me-2"></span>
                                Descarregar
                            </button>

                            <button
                                v-else
                                type="button"
                                class="btn-outline"
                                :disabled="Boolean(pendingFor(pack))"
                                @click="openRequest(pack)"
                            >
                                {{ pendingFor(pack) ? "Aguarda validação" : `Desbloquear ${PRICE} MT` }}
                            </button>
                        </header>

                        <p v-if="unlockedFor(pack)" class="hint ok">
                            Desbloqueado {{ expiryLabel(pack) }}.
                        </p>
                        <p v-else-if="pendingFor(pack)" class="hint pending">
                            Pedido {{ pendingFor(pack).reference }} · aguarda validação do administrador.
                        </p>

                        <div v-if="unlockGroup === pack.key" class="request">
                            <p>
                                Pagamento único de <strong>{{ PRICE }} MT</strong> para desbloquear
                                <strong>{{ pack.label }}</strong>, válido até ao fim da subscrição.
                            </p>
                            <div class="fields">
                                <select v-model="provider">
                                    <option value="mpesa">M-Pesa</option>
                                    <option value="emola">e-Mola</option>
                                </select>
                                <input v-model="phone" type="tel" inputmode="numeric" placeholder="Número de telemóvel">
                                <button type="button" :disabled="requesting" @click="sendRequest(pack)">
                                    <span v-if="requesting" class="spinner-border spinner-border-sm me-2"></span>
                                    Pedir desbloqueio
                                </button>
                            </div>
                            <small v-if="requestError" class="error-text">{{ requestError }}</small>
                        </div>
                    </article>
                </div>
            </main>
        </div>
    </div>
</template>

<style scoped>
.frequent-page { min-height: 100vh; background: #f3f8fb; color: #1f2937; }
.layout { display: flex; align-items: flex-start; }
.content { flex: 1; min-width: 0; padding: 24px; }

.page-head { padding: 24px 26px; border-radius: 18px; color: #fff; background: linear-gradient(120deg, #173653, #2d607e); margin-bottom: 18px; }
.eyebrow { font-size: .66rem; font-weight: 800; letter-spacing: 1.4px; color: #8fd8cf; }
.page-head h1 { margin: 6px 0; font-size: 1.6rem; font-weight: 800; }
.page-head p { margin: 0; max-width: 640px; font-size: .86rem; color: #d8e7f1; line-height: 1.6; }

.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 14px; }

.card { border: 1px solid #e6edf2; border-radius: 14px; background: #fff; overflow: hidden; }
.card-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; padding: 14px 16px; }
.card-head h2 { margin: 0 0 3px; font-size: .98rem; font-weight: 800; color: #173653; }
.card-head small { color: #6b8296; font-size: .75rem; }

.btn-primary, .btn-outline { padding: 7px 12px; border-radius: 9px; font-size: .75rem; font-weight: 700; white-space: nowrap; }
.btn-primary { border: 1px solid #1185b5; background: #1185b5; color: #fff; }
.btn-outline { border: 1px solid #2d607e; background: transparent; color: #1d4a63; }
.btn-outline:disabled { opacity: .6; cursor: not-allowed; }

.hint { margin: 0; padding: 8px 16px; font-size: .74rem; }
.hint.ok { color: #167653; background: #f2fbf7; }
.hint.pending { color: #8a5a00; background: #fff8e8; }

.request { padding: 10px 16px 14px; border-top: 1px dashed #e2ecf2; background: #fafcfe; }
.request p { margin: 0 0 8px; font-size: .76rem; color: #3d5567; line-height: 1.5; }
.fields { display: flex; flex-wrap: wrap; gap: 8px; }
.fields select, .fields input { padding: 6px 8px; border: 1px solid #cfdde7; border-radius: 8px; font-size: .78rem; }
.fields input { max-width: 170px; }
.fields button { padding: 7px 12px; border: 1px solid #0d6efd; border-radius: 8px; background: #0d6efd; color: #fff; font-size: .75rem; font-weight: 700; }

.notice { padding: 10px 14px; border-radius: 10px; font-size: .82rem; margin: 0 0 12px; }
.notice.success { background: #f2fbf7; color: #167653; }
.notice.error { background: #fff2f2; color: #b02a37; }

.state { display: grid; gap: 6px; padding: 30px; border-radius: 14px; background: #fff; border: 1px dashed #d7e3ec; color: #5a7285; text-align: center; }

@media (max-width: 860px) {
    .layout { flex-direction: column; }
    .content { width: 100%; }
}
</style>
