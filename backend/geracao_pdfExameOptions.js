

import {
    ref,
    shallowRef,
    computed,
    nextTick
} from "vue";

import api from "../../services/api.js";
import * as pdfjsLib from "pdfjs-dist";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

// Estado do PDF e das respostas
const questions = ref([]);
const answers = ref({});
const activeQuestionIndex = ref(0);
const pdfViewportRef = ref(null);
const pdfPages = shallowRef([]);
const pdfPageCount = ref(0);
const activePdfPage = ref(1);
const detectedQuestionGroups = ref(0);
const syncEnabled = ref(true);

const documentLoading = ref(false);
const documentError = ref("");

const pdfCanvasRefs = new Map();

let pdfLoadingTask = null;
let pdfDocumentInstance = null;
let pdfResizeObserver = null;
let pdfResizeTimer = null;
let pdfRenderActive = false;
let pdfRenderPending = false;

// Todas as bolinhas posicionadas sobre o PDF
const pdfOverlayTargets = computed(() =>
    pdfPages.value.flatMap(page => page.targets || [])
);

// Verifica se as alternativas de uma questão foram posicionadas no PDF
const questionHasCompletePdfOverlay = (question) => {
    const options = question.question?.options || [];

    const mapped = new Set(
        pdfOverlayTargets.value
            .filter(target => target.questionId === question.id)
            .map(target => target.optionId)
    );

    return options.length > 0 &&
        options.every(option => mapped.has(option.id));
};

const pdfOverlayReady = computed(() =>
    questions.value.length > 0 &&
    questions.value.every(questionHasCompletePdfOverlay)
);

const unmappedQuestions = computed(() =>
    questions.value.filter(
        question => !questionHasCompletePdfOverlay(question)
    )
);

const selectedFor = (question) =>
    answers.value[question.id]?.selected_option_id || null;

const setPdfCanvas = (element, pageNumber) => {
    if (element) {
        pdfCanvasRefs.set(pageNumber, element);
    } else {
        pdfCanvasRefs.delete(pageNumber);
    }
};

// Carrega o documento associado ao exame
const loadExamDocument = async (examId) => {
    if (!examId) {
        documentError.value =
            "Não foi possível identificar o exame associado a esta tentativa.";
        return;
    }

    documentLoading.value = true;
    documentError.value = "";

    try {
        const response = await api.get(
            `/exams/${examId}/document`,
            { responseType: "blob" }
        );

        if (pdfLoadingTask) {
            await pdfLoadingTask.destroy();
        }

        pdfPages.value = [];
        pdfCanvasRefs.clear();
        detectedQuestionGroups.value = 0;

        const bytes = new Uint8Array(
            await response.data.arrayBuffer()
        );

        pdfLoadingTask = pdfjsLib.getDocument({ data: bytes });
        pdfDocumentInstance = await pdfLoadingTask.promise;
        pdfPageCount.value = pdfDocumentInstance.numPages;

        await nextTick();
        await renderPdfPages();

        pdfResizeObserver?.disconnect();

        if (pdfViewportRef.value && window.ResizeObserver) {
            pdfResizeObserver = new ResizeObserver(
                schedulePdfRerender
            );
            pdfResizeObserver.observe(pdfViewportRef.value);
        }
    } catch (err) {
        console.error("Erro ao carregar PDF do exame:", err);
        documentError.value =
            err.response?.data?.message ||
            "Não foi possível abrir o enunciado PDF deste exame.";
    } finally {
        documentLoading.value = false;
    }
};

// Procura no texto do PDF as alternativas A, B, C, D e E
const detectAlternativeGroups = (items, viewport) => {
    const labels = [];

    for (const item of items) {
        const match = String(item.str || "")
            .trim()
            .match(/^([A-E])[.)](?:\s|$)/);

        if (!match) continue;

        // Converte as coordenadas internas do PDF para coordenadas visuais
        const transform = pdfjsLib.Util.transform(
            viewport.transform,
            item.transform
        );

        labels.push({
            letter: match[1],
            x: transform[4],
            baselineY: transform[5],
            fontHeight:
                Math.hypot(transform[2], transform[3]) || 12
        });
    }

    // Ordena de cima para baixo e, na mesma linha, da esquerda para a direita
    labels.sort((a, b) =>
        Math.round(a.baselineY * 2) -
            Math.round(b.baselineY * 2) ||
        a.x - b.x
    );

    const groups = [];
    let group = [];

    for (const label of labels) {
        if (label.letter === "A") {
            group = [label];
            continue;
        }

        const expectedLetter = "ABCDE"[group.length];

        if (group.length && label.letter === expectedLetter) {
            group.push(label);

            if (group.length === 5) {
                groups.push(group);
                group = [];
            }
        }
    }

    return groups;
};

// Associa cada grupo A-E à questão e cria as posições dos círculos
const buildPageTargets = (
    groups,
    pageNumber,
    questionStartIndex,
    pageWidth
) => {
    const targets = [];

    groups.forEach((group, groupIndex) => {
        const questionIndex = questionStartIndex + groupIndex;
        const question = questions.value[questionIndex];

        if (!question) return;

        group.forEach(label => {
            const option = (
                question.question?.options || []
            ).find(item =>
                String(item.option_letter || "")
                    .trim()
                    .toUpperCase() === label.letter
            );

            if (!option) return;

            const diameter = 19;

            targets.push({
                question,
                questionId: question.id,
                questionIndex,
                questionNumber: question.question_number,
                option,
                optionId: option.id,
                letter: label.letter,
                pageNumber,

                // Coloca o círculo junto da letra da alternativa
                x: Math.max(
                    3,
                    Math.min(
                        pageWidth - diameter - 3,
                        label.x - diameter - 5
                    )
                ),

                y: Math.max(
                    3,
                    label.baselineY -
                        label.fontHeight / 2 -
                        diameter / 2
                )
            });
        });
    });

    return targets;
};

// Desenha as páginas do PDF e cria as bolinhas sobre as alternativas
const renderPdfPages = async () => {
    if (!pdfDocumentInstance || !pdfViewportRef.value) return;

    if (pdfRenderActive) {
        pdfRenderPending = true;
        return;
    }

    pdfRenderActive = true;

    try {
        const container = pdfViewportRef.value;
        const width = Math.max(320, container.clientWidth - 24);

        const pageData = [];
        const questionGroupsByPage = [];

        for (
            let pageNumber = 1;
            pageNumber <= pdfDocumentInstance.numPages;
            pageNumber += 1
        ) {
            const page = await pdfDocumentInstance.getPage(pageNumber);
            const baseViewport = page.getViewport({ scale: 1 });

            const viewport = page.getViewport({
                scale: width / baseViewport.width
            });

            const textContent = await page.getTextContent();

            const groups = detectAlternativeGroups(
                textContent.items,
                viewport
            );

            pageData.push({
                number: pageNumber,
                width: viewport.width,
                height: viewport.height,
                page,
                viewport,
                targets: []
            });

            questionGroupsByPage.push(groups);
        }

        detectedQuestionGroups.value =
            questionGroupsByPage.reduce(
                (total, groups) => total + groups.length,
                0
            );

        // Só posiciona as bolinhas automaticamente quando a quantidade
        // de grupos detectados corresponde à quantidade de questões.
        // Assim, evita deslocar respostas para a questão errada.
        if (
            detectedQuestionGroups.value ===
            questions.value.length
        ) {
            let questionStartIndex = 0;

            pageData.forEach((page, index) => {
                page.targets = buildPageTargets(
                    questionGroupsByPage[index],
                    page.number,
                    questionStartIndex,
                    page.width
                );

                questionStartIndex +=
                    questionGroupsByPage[index].length;
            });
        }

        pdfPages.value = pageData;
        await nextTick();

        const outputScale = Math.min(
            window.devicePixelRatio || 1,
            2
        );

        for (const pageDataItem of pageData) {
            const canvas = pdfCanvasRefs.get(
                pageDataItem.number
            );

            if (!canvas) continue;

            canvas.width = Math.floor(
                pageDataItem.width * outputScale
            );
            canvas.height = Math.floor(
                pageDataItem.height * outputScale
            );

            canvas.style.width =
                `${pageDataItem.width}px`;
            canvas.style.height =
                `${pageDataItem.height}px`;

            const context = canvas.getContext(
                "2d",
                { alpha: false }
            );

            await pageDataItem.page.render({
                canvasContext: context,
                viewport: pageDataItem.viewport,
                transform:
                    outputScale === 1
                        ? null
                        : [
                            outputScale, 0, 0,
                            outputScale, 0, 0
                        ]
            }).promise;
        }

        activePdfPage.value = 1;
    } catch (err) {
        console.error(
            "Erro ao desenhar as páginas do PDF:",
            err
        );
        documentError.value =
            "Não foi possível desenhar este PDF no painel.";
    } finally {
        pdfRenderActive = false;

        if (pdfRenderPending) {
            pdfRenderPending = false;
            await nextTick();
            renderPdfPages();
        }
    }
};

const schedulePdfRerender = () => {
    clearTimeout(pdfResizeTimer);
    pdfResizeTimer = setTimeout(renderPdfPages, 180);
};

// Guarda a opção escolhida na bolinha do PDF
const selectPdfOption = (target) => {
    activeQuestionIndex.value = target.questionIndex;
    activePdfPage.value = target.pageNumber;

    selectOption(target.question, target.option);
};

// Vai até à questão escolhida no painel de navegação
const goToQuestion = (index) => {
    if (
        index < 0 ||
        index >= questions.value.length
    ) {
        return;
    }

    activeQuestionIndex.value = index;
    scrollPdfToQuestion(index);
};

const scrollPdfToQuestion = (index) => {
    const container = pdfViewportRef.value;

    const target =
        pdfOverlayTargets.value.find(item =>
            item.questionIndex === index &&
            item.letter === "A"
        ) ||
        pdfOverlayTargets.value.find(item =>
            item.questionIndex === index
        );

    if (!container || !target) return;

    const pageElement = container.querySelector(
        `[data-pdf-page="${target.pageNumber}"]`
    );

    if (!pageElement) return;

    activePdfPage.value = target.pageNumber;

    container.scrollTo({
        top: pageElement.offsetTop + target.y - 90,
        behavior: "smooth"
    });
};

// Ao deslocar o PDF, actualiza a questão activa no navegador
const handlePdfScroll = () => {
    const container = pdfViewportRef.value;

    if (
        !container ||
        !pdfOverlayTargets.value.length
    ) {
        return;
    }

    const anchor =
        container.scrollTop +
        Math.min(150, container.clientHeight * 0.28);

    const visiblePage = pdfPages.value
        .map(page => ({
            page,
            element: container.querySelector(
                `[data-pdf-page="${page.number}"]`
            )
        }))
        .filter(item => item.element)
        .reduce((closest, item) => {
            const top = item.element.offsetTop;
            const bottom =
                top + item.element.offsetHeight;

            const distance =
                anchor < top
                    ? top - anchor
                    : anchor > bottom
                        ? anchor - bottom
                        : 0;

            return !closest || distance < closest.distance
                ? { ...item, distance }
                : closest;
        }, null);

    if (!visiblePage?.page.targets.length) return;

    const nearestTarget =
        visiblePage.page.targets.reduce(
            (closest, target) => {
                const distance = Math.abs(
                    visiblePage.element.offsetTop +
                    target.y -
                    anchor
                );

                return !closest || distance < closest.distance
                    ? { target, distance }
                    : closest;
            },
            null
        )?.target;

    if (!nearestTarget) return;

    activePdfPage.value = nearestTarget.pageNumber;

    if (syncEnabled.value) {
        activeQuestionIndex.value =
            nearestTarget.questionIndex;
    }
};



<style>
    .pdf-pages-scroll {
    position: relative;
    flex: 1 1 0;
    height: 0;
    min-height: 0;
    overflow: auto;
    padding: 12px 10px;
    background: #e8eef2;
    scrollbar-width: thin;
    scrollbar-color: #9cafbd #e8eef2;
}

.pdf-page-shell {
    position: relative;
    margin: 0 auto 14px;
    overflow: hidden;
    background: #fff;
    box-shadow: 0 2px 12px rgba(24, 48, 68, .18);
}

.pdf-page-canvas {
    display: block;
}

.pdf-answer-bubble {
    position: absolute;
    z-index: 2;
    width: 19px;
    height: 19px;
    display: grid;
    place-items: center;
    padding: 0;
    border: 2px solid #657886;
    border-radius: 50%;
    background: rgba(255, 255, 255, .92);
    cursor: pointer;
    transition:
        transform .12s ease,
        background .12s ease,
        border-color .12s ease,
        box-shadow .12s ease;
}

.pdf-answer-bubble::after {
    content: "";
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: transparent;
}

.pdf-answer-bubble:hover {
    transform: scale(1.14);
    border-color: #1687b0;
}

.pdf-answer-bubble.current {
    box-shadow: 0 0 0 3px rgba(22, 135, 176, .2);
}

.pdf-answer-bubble.selected {
    border-color: #1185b5;
    background: #1185b5;
}

.pdf-answer-bubble.selected::after {
    background: #fff;
}
</style>