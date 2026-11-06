// =====================================================
// GABARITOS — "Exames UPLOAD CANDIDO 23.10.2026" (v2)
//
// Igual ao import_candidate_keys.mjs, mas escolhe a
// alternativa pela TEXTO da opção correcta (quando o
// gabarito a traz), e só usa a letra como fallback.
//
// Isto corrige enunciados cujas alternativas foram
// extraídas com letras diferentes do PDF oficial
// (ex.: Física 2024-I, Física 2023-I/II).
//
// Uso:
//   node scripts/import_candidate_keys_v2.mjs            (dry-run)
//   node scripts/import_candidate_keys_v2.mjs --apply
// =====================================================

import "dotenv/config";
import fs from "fs";
import path from "path";

import {
    sequelize,
    Exam,
    ExamDocument,
    ExamQuestion,
    Question,
    QuestionOption,
    ExtractedQuestion,
    ExtractedQuestionOption
} from "../src/models/index.js";

import PdfExtractionService from "../src/services/pdfExtractionService.js";

const ROOT = String.raw`D:\Admissao MZ\Exames\Exames UPLOAD CANDIDO 23.10.2026`;
const UPDIR = path.resolve("src/uploads/exams");
const APPLY = process.argv.includes("--apply");
const ONLY = Number((process.argv.find((a) => a.startsWith("--only=")) || "").split("=")[1]) || 0;
const VERBOSE = process.argv.includes("--verbose");

const PDF = (rel) => path.join(ROOT, rel);

// [subjectDir, yearDir, keyFile, keyType, examId, brochureSection|null]
// Nota: a brochura de Física tem os rótulos 2023-I/2023-II
// trocados face aos enunciados da BD; por isso o exame
// 158 (Física I) usa a secção 2023-II e o 160 (Física II)
// usa a 2023-I.
const ENTRIES = [
    ["FISICA", "2004", "Passei! — Preparação para exames em Moçambique.pdf", "passei", 531],
    ["FISICA", "2005", "Passei! — Preparação para exames em Moçambique.pdf", "passei", 521],
    ["FISICA", "2006", "Passei! — Preparação para exames em Moçambique.pdf", "passei", 517],
    ["FISICA", "2007", "Física_2007_Normal.pdf", "passei", 511],
    ["FISICA", "2008", "Física_2008_Normal.pdf", "passei", 502],
    ["FISICA", "2010", "Passei! — Preparação para exames em Moçambique.pdf", "passei", 484],
    ["FISICA", "2011", "Passei! — Preparação para exames em Moçambique.pdf", "passei", 469],
    ["FISICA", "2025 - 2013", "BROCHURA-FISICA-RESOLUCAO-2.pdf", "brochure", 453, "2013"],
    ["FISICA", "2025 - 2013", "BROCHURA-FISICA-RESOLUCAO-2.pdf", "brochure", 434, "2014"],
    ["FISICA", "2025 - 2013", "BROCHURA-FISICA-RESOLUCAO-2.pdf", "brochure", 405, "2016"],
    ["FISICA", "2025 - 2013", "BROCHURA-FISICA-RESOLUCAO-2.pdf", "brochure", 125, "2018"],
    ["FISICA", "2025 - 2013", "BROCHURA-FISICA-RESOLUCAO-2.pdf", "brochure", 126, "2019"],
    ["FISICA", "2025 - 2013", "BROCHURA-FISICA-RESOLUCAO-2.pdf", "brochure", 127, "2020"],
    ["FISICA", "2025 - 2013", "BROCHURA-FISICA-RESOLUCAO-2.pdf", "brochure", 122, "2021-I"],
    ["FISICA", "2025 - 2013", "BROCHURA-FISICA-RESOLUCAO-2.pdf", "brochure", 123, "2021-II"],
    ["FISICA", "2025 - 2013", "BROCHURA-FISICA-RESOLUCAO-2.pdf", "brochure", 141, "2022-I"],
    ["FISICA", "2025 - 2013", "BROCHURA-FISICA-RESOLUCAO-2.pdf", "brochure", 142, "2022-II"],
    ["FISICA", "2025 - 2013", "BROCHURA-FISICA-RESOLUCAO-2.pdf", "brochure", 158, "2023-II"],
    ["FISICA", "2025 - 2013", "BROCHURA-FISICA-RESOLUCAO-2.pdf", "brochure", 160, "2023-I"],
    ["FISICA", "2025 - 2013", "BROCHURA-FISICA-RESOLUCAO-2.pdf", "brochure", 148, "2024-I"],
    ["FISICA", "2025 - 2013", "BROCHURA-FISICA-RESOLUCAO-2.pdf", "brochure", 159, "2024-II"],
    ["FISICA", "2025 - 2013", "BROCHURA-FISICA-RESOLUCAO-2.pdf", "brochure", 149, "2025-I"],
    ["FISICA", "2025 - 2013", "BROCHURA-FISICA-RESOLUCAO-2.pdf", "brochure", 150, "2025-II"],

    ["FRANCES", "2004", "41_Ensino_Superior_UEM_Francês_2004_Normal.pdf", "guia", 529],
    ["FRANCES", "2005", "901fe9f6-67f0-47da-adca-76b54a886187.pdf", "guia", 519],
    ["FRANCES", "2007", "98_Ensino_Superior_UEM_Francês_2007_Normal.pdf", "guia", 507],
    ["FRANCES", "2013", "38c61570-dfd8-459e-80bc-4548e27922ab.pdf", "guia", 448],
    ["FRANCES", "2014", "2dc30df9-1a9a-4a3e-a9af-e4c74ac72d18.pdf", "guia", 431],
    ["FRANCES", "2016", "Passei! — Preparação para exames em Moçambique.pdf", "passei", 389],
    ["FRANCES", "2017", "Passei! — Preparação para exames em Moçambique.pdf", "passei", 364],
    ["FRANCES", "2018", "Passei! — Preparação para exames em Moçambique.pdf", "passei", 345],
    ["FRANCES", "2019", "Passei! — Preparação para exames em Moçambique.pdf", "passei", 317],
    ["FRANCES", "2020", "Passei! — Preparação para exames em Moçambique.pdf", "passei", 303],
    ["FRANCES", "2021", "Passei! — Preparação para exames em Moçambique.pdf", "passei", 279],
    ["FRANCES", "2022", "Passei! — Preparação para exames em Moçambique.pdf", "passei", 254],
    ["FRANCES", "2023", "Passei! — Preparação para exames em Moçambique.pdf", "passei", 221],
    ["FRANCES", "2024", "Resolucao Frances 2024.pdf", "passei", 199],
    ["FRANCES", "2025", "Francês - UEM 2025.pdf", "guia", 171],

    ["GEOGRAFIA", "2004", "Passei! — Preparação para exames em Moçambique.pdf", "passei", 530],
    ["GEOGRAFIA", "2005", "Passei! — Preparação para exames em Moçambique.pdf", "passei", 526],
    ["GEOGRAFIA", "2006", "Passei! — Preparação para exames em Moçambique.pdf", "passei", 518],
    ["GEOGRAFIA", "2007", "Passei! — Preparação para exames em Moçambique.pdf", "passei", 513],
    ["GEOGRAFIA", "2008", "Passei! — Preparação para exames em Moçambique.pdf", "passei", 503],
    ["GEOGRAFIA", "2013", "Passei! — Preparação para exames em Moçambique.pdf", "passei", 457],
    ["GEOGRAFIA", "2014", "Passei! — Preparação para exames em Moçambique.pdf", "passei", 441],
    ["GEOGRAFIA", "2016", "Passei! — Preparação para exames em Moçambique.pdf", "passei", 410],
    ["GEOGRAFIA", "2017", "Passei! — Preparação para exames em Moçambique.pdf", "passei", 380],
    ["GEOGRAFIA", "2018", "Passei! — Preparação para exames em Moçambique.pdf", "passei", 363],
    ["GEOGRAFIA", "2019", "Passei! — Preparação para exames em Moçambique.pdf", "passei", 340],
    ["GEOGRAFIA", "2020", "Passei! — Preparação para exames em Moçambique.pdf", "passei", 314],
    ["GEOGRAFIA", "2021", "Passei! — Preparação para exames em Moçambique.pdf", "passei", 298],
    ["GEOGRAFIA", "2022", "UEM_2022_Guia_Geografia_I.pdf", "guia2022", 273],
    ["GEOGRAFIA", "2022", "UEM_2022_Guia_Geografia_II.pdf", "guia2022", 274],
    ["GEOGRAFIA", "2024", "Geografia-I-R1.pdf", "passei", 216],
    ["GEOGRAFIA", "2024", "Geografia-II-R2.pdf", "passei", 214],
    ["GEOGRAFIA", "2025", "Geografia I - UEM 2025 (I).pdf", "guia", 190],

    ["HISTORIA", "2005", "Passei! — Preparação para exames em Moçambique.pdf", "passei", 520],
    ["HISTORIA", "2006", "Passei! — Preparação para exames em Moçambique.pdf", "passei", 514],
    ["HISTORIA", "2007", "Passei! — Preparação para exames em Moçambique.pdf", "passei", 506],
    ["HISTORIA", "2008", "Passei! — Preparação para exames em Moçambique.pdf", "passei", 497],
    ["HISTORIA", "2013", "Passei! — Preparação para exames em Moçambique.pdf", "passei", 443],
    ["HISTORIA", "2014", "Passei! — Preparação para exames em Moçambique.pdf", "passei", 428],
    ["HISTORIA", "2016", "Passei! — Preparação para exames em Moçambique.pdf", "passei", 388],
    ["HISTORIA", "2017", "Passei! — Preparação para exames em Moçambique.pdf", "passei", 367],
    ["HISTORIA", "2018", "Passei! — Preparação para exames em Moçambique.pdf", "passei", 343],
    ["HISTORIA", "2019", "Passei! — Preparação para exames em Moçambique.pdf", "passei", 319],
    ["HISTORIA", "2020", "Passei! — Preparação para exames em Moçambique.pdf", "passei", 301],
    ["HISTORIA", "2022", "UEM_2022_Guia_Historia_I.pdf", "guia2022", 252],
    ["HISTORIA", "2022", "UEM_2022_Guia_Historia_II.pdf", "passei", 250],
    ["HISTORIA", "2024", "História I Resposta.pdf", "guia", 195],
    ["HISTORIA", "2024", "História II Resposta.pdf", "passei", 196],
    ["HISTORIA", "2025", "História I - UEM 2025 (I).pdf", "guia", 169],

    ["INGLES_new", "2004", "Passei! — Preparação para exames em Moçambique.pdf", "passei", 528],
    ["INGLES_new", "2005", "Passei! — Preparação para exames em Moçambique.pdf", "passei", 524],
    ["INGLES_new", "2006", "Passei! — Preparação para exames em Moçambique.pdf", "passei", 515],
    ["INGLES_new", "2007", "Passei! — Preparação para exames em Moçambique.pdf", "passei", 508],
    ["INGLES_new", "2013", "Passei! — Preparação para exames em Moçambique.pdf", "passei", 444],
    ["INGLES_new", "2017", "Passei! — Preparação para exames em Moçambique.pdf", "passei", 365],
    ["INGLES_new", "2018", "Passei! — Preparação para exames em Moçambique.pdf", "passei", 344],
    ["INGLES_new", "2019", "Passei! — Preparação para exames em Moçambique.pdf", "passei", 315],
    ["INGLES_new", "2020", "Passei! — Preparação para exames em Moçambique.pdf", "passei", 302],
    ["INGLES_new", "2021", "Passei! — Preparação para exames em Moçambique.pdf", "passei", 277],
    ["INGLES_new", "2022", "Passei! — Preparação para exames em Moçambique.pdf", "passei", 253],
    ["INGLES_new", "2023", "Passei! — Preparação para exames em Moçambique.pdf", "passei", 219],
    ["INGLES_new", "2024", "Passei! — Preparação para exames em Moçambique.pdf", "passei", 198],
    ["INGLES_new", "2025", "Inglês - UEM 2025.pdf", "guia", 167]
];

// -------------------------------------------------
// PARSERS
// -------------------------------------------------

const cleanText = (value) => String(value || "").replace(/\s+/g, " ").trim();

const normalize = (s) => String(s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");

const bigrams = (s) => {
    const out = new Set();
    const v = normalize(s);
    for (let i = 0; i < v.length - 1; i++) out.add(v.slice(i, i + 2));
    return out;
};

const dice = (a, b) => {
    const A = bigrams(a);
    const B = bigrams(b);
    if (!A.size || !B.size) return 0;
    let inter = 0;
    for (const g of A) if (B.has(g)) inter++;
    return (2 * inter) / (A.size + B.size);
};

const splitNumericBlocks = (text) => {
    const blocks = new Map();
    let current = null;
    let buf = [];

    const flush = () => {
        if (current) {
            const old = blocks.get(current) || "";
            blocks.set(current, (old + "\n" + buf.join("\n")).trim());
        }
        buf = [];
    };

    for (const line of text.split("\n")) {
        const t = line.trim();
        const m = t.match(/^(\d{1,3})\.(?:\s|$)/);
        if (m && Number(m[1]) >= 1 && Number(m[1]) <= 120) {
            flush();
            current = Number(m[1]);
            buf.push(t.replace(/^(\d{1,3})\.(?:\s|$)/, ""));
            continue;
        }
        if (current) buf.push(line);
    }
    flush();

    return blocks;
};

const parsePassei = (text) => {
    const answers = {};
    let current = null;

    for (const raw of text.split("\n")) {
        const line = raw.trim();
        if (!line) continue;

        const start = line.match(/^(\d{1,3})\.(?:\s|$)/);
        if (start && Number(start[1]) >= 1 && Number(start[1]) <= 120) {
            current = Number(start[1]);
        }

        const correta = line.match(/Correta\s*:\s*([A-E])\b/i);
        if (correta && current && !answers[current]) {
            answers[current] = correta[1].toUpperCase();
            continue;
        }

        const resposta = line.match(/Resposta\s*:\s*([A-E])\b/i);
        if (resposta && current && !answers[current]) {
            answers[current] = resposta[1].toUpperCase();
        }
    }

    return { answers, blocks: new Map() };
};

const parseGuia = (text) => {
    const blocks = new Map();

    for (const [n, block] of splitNumericBlocks(text)) {
        let letter = null;
        let answerText = null;

        const inline = block.match(/([A-E])\)\s*([^\n]*?)\s*\[CORRECTA\]/i);
        if (inline) {
            letter = inline[1].toUpperCase();
            answerText = inline[2];
        }

        if (!letter) {
            const before = block.match(/\[CORRECTA\]\s*([A-E])\)\s*([^\n]*)/i);
            if (before) {
                letter = before[1].toUpperCase();
                answerText = before[2];
            }
        }

        if (!letter) continue;

        // completa o texto da opção se ficou vazio
        if (!answerText || !answerText.trim()) {
            const line = block.split("\n").find((l) =>
                new RegExp(`^\\s*${letter}\\)`, "i").test(l.trim())
            );
            if (line) answerText = line.replace(new RegExp(`^\\s*${letter}\\)\\s*`, "i"), "");
        }

        blocks.set(n, { letter, text: cleanText(answerText) });
    }

    return { answers: Object.fromEntries([...blocks].map(([n, b]) => [n, b.letter])), blocks };
};

const parseGuia2022 = (text) => {
    const blocks = new Map();

    for (const [n, block] of splitNumericBlocks(text)) {
        let letter = null;
        let answerText = null;

        const direct = block.match(/Resposta\s+Correta\s*:\s*([A-E])\.?\s*([^\n]*)/i);
        if (direct) {
            letter = direct[1].toUpperCase();
            answerText = direct[2];
        }

        if (!letter) {
            const opt = block.match(/^\s*([A-E])\.\s*([^\n]*)/m);
            if (opt) {
                letter = opt[1].toUpperCase();
                answerText = opt[2];
            }
        }

        if (!letter) continue;
        blocks.set(n, { letter, text: cleanText(answerText) });
    }

    return { answers: Object.fromEntries([...blocks].map(([n, b]) => [n, b.letter])), blocks };
};

const brochureCandidate = (line, nextLine = "", previousLine = "") => {
    const t = line.trim();

    if (/^\d{1,3}\.\s*$/.test(t)) return Number(t.slice(0, -1));

    if (/^\d{1,3}\s*$/.test(t)) {
        const next = String(nextLine || "").trim();
        const prev = String(previousLine || "").trim();
        const afterAnswer = /Sol\.?\s*:/i.test(prev)
            || /Examedeadmiss[ãa]odeF[íi]sicaDAUP[áa]gina/i.test(prev);
        if (afterAnswer && /^[A-ZÀ-ÖØ-Þ][^\n]{7,}/.test(next)) return Number(t);
        return null;
    }

    const dotted = t.match(/^(\d{1,3})\s*\.\s*[A-ZÀ-ÖØ-Þ]/);
    if (dotted) return Number(dotted[1]);

    const glued = t.match(/^(\d{1,3})[A-ZÀ-ÖØ-Þ]/);
    if (glued) return Number(glued[1]);

    return null;
};

const extractBrochureAnswerText = (block, letter) => {
    const cleaned = cleanText(block);
    const end = cleaned.search(/Dados|Resolu[çc][ãa]o|Sol\./i);
    const region = end > 0 ? cleaned.slice(0, end) : cleaned;

    let start = -1;
    for (const m of region.matchAll(/([A-E])\.\s*/g)) {
        if (m[1] !== "A") continue;
        if (/B\.\s*/.test(region.slice(m.index + m[0].length))) start = m.index;
    }

    const options = start >= 0 ? region.slice(start) : region;
    const marker = /([A-E])\.\s*/g;
    const found = [];

    for (const m of options.matchAll(marker)) {
        found.push({ letter: m[1], index: m.index, end: m.index + m[0].length });
    }

    for (let i = 0; i < found.length; i++) {
        if (found[i].letter !== letter) continue;
        const next = found.slice(i + 1).find((f) => f.index > found[i].index);
        const text = options.slice(found[i].end, next ? next.index : options.length);
        if (text.trim()) return cleanText(text);
    }

    return null;
};

const parseBrochure = (text) => {
    const sections = new Map();
    let current = null;
    let buffer = [];

    const flush = () => {
        if (current) {
            const prev = sections.get(current) || "";
            sections.set(current, prev + "\n" + buffer.join("\n"));
        }
        buffer = [];
    };

    for (const line of text.split("\n")) {
        const heading = line.match(/Resolu[çc][ãa]odoExamedeAdmiss[ãa]ode(20\d{2})(?:[–-](I{1,3}))?/i);
        if (heading) {
            flush();
            current = heading[1] + (heading[2] ? `-${heading[2].toUpperCase()}` : "");
            continue;
        }
        if (current) buffer.push(line);
    }
    flush();

    const result = new Map();

    for (const [section, content] of sections) {
        const lines = content.split("\n");
        const blocks = new Map();
        let q = 0;
        let linesBuf = [];

        const flushBlock = () => {
            if (q) blocks.set(q, linesBuf.join("\n"));
            linesBuf = [];
        };

        for (let index = 0; index < lines.length; index++) {
            const line = lines[index];
            const nextLine = lines.slice(index + 1, index + 4).find((x) => x.trim()) || "";
            const previousLine = lines.slice(0, index).reverse().find((x) => x.trim()) || "";

            const candidate = brochureCandidate(line, nextLine, previousLine);

            if (candidate !== null) {
                const first = q === 0 && (candidate === 1 || candidate === 41);
                if (first || candidate === q + 1) {
                    flushBlock();
                    q = candidate;
                }
            }

            if (q) linesBuf.push(line);
        }
        flushBlock();

        const answers = {};
        const answerMap = new Map();

        for (const [number, block] of blocks) {
            const sol = block.match(/Sol\.?\s*:\s*\[?\s*([A-E])\b/i);
            if (!sol) continue;
            const letter = sol[1].toUpperCase();
            answers[number] = letter;
            answerMap.set(number, {
                letter,
                text: extractBrochureAnswerText(block, letter)
            });
        }

        result.set(section, { answers, blocks: answerMap });
    }

    return result;
};

// -------------------------------------------------
// ESTADO
// -------------------------------------------------

const examQuestionMap = async (examId) => {
    const links = await ExamQuestion.findAll({
        where: { exam_id: examId },
        include: [{
            model: Question,
            as: "question",
            include: [{ model: QuestionOption, as: "options" }]
        }],
        order: [["question_number", "ASC"]]
    });

    const extracted = await ExtractedQuestion.findAll({
        where: { exam_id: examId },
        include: [{ model: ExtractedQuestionOption, as: "options" }],
        order: [["question_number", "ASC"]]
    });

    const map = new Map();

    for (const link of links) {
        map.set(Number(link.question_number), {
            source: "legacy",
            id: link.question.id,
            options: link.question.options || []
        });
    }

    for (const q of extracted) {
        if (!map.has(Number(q.question_number))) {
            map.set(Number(q.question_number), {
                source: "extracted",
                id: q.id,
                options: q.options || []
            });
        }
    }

    return { map, links, extracted };
};

const shiftAnswers = (answers, questionNumbers) => {
    const keys = Object.keys(answers).map(Number).sort((a, b) => a - b);
    const nums = questionNumbers.slice().sort((a, b) => a - b);
    if (!keys.length || !nums.length) return { answers, offset: 0 };

    const overlap = keys.filter((n) => nums.includes(n)).length;
    if (overlap === 0 && keys[0] >= 41 && nums[nums.length - 1] <= 40) {
        const shifted = {};
        for (const [n, letter] of Object.entries(answers)) {
            const value = Number(n) - 40;
            if (value >= 1) shifted[value] = letter;
        }
        return { answers: shifted, offset: -40 };
    }

    return { answers, offset: 0 };
};

const pickOption = (options, letter, answerText, log) => {
    if (!options?.length) return null;

    if (answerText && normalize(answerText).length >= 3) {
        const scored = options.map((option) => ({
            option,
            score: dice(answerText, option.option_text)
        })).sort((a, b) => b.score - a.score);

        const best = scored[0];
        const second = scored[1];
        const margin = best.score - (second?.score || 0);

        if (best.score >= 0.6 && margin >= 0.1) {
            log.textHits++;
            if (String(best.option.option_letter).toUpperCase() !== letter) {
                log.textOverrides++;
                log.overrides.push({
                    letter,
                    chosen: String(best.option.option_letter).toUpperCase(),
                    text: answerText,
                    optionText: best.option.option_text
                });
            }
            return best.option;
        }
    }

    log.letterHits++;
    return options.find(
        (option) => String(option.option_letter).toUpperCase() === letter
    ) || null;
};

const existingDocument = async (examId, keyPath) => {
    const docs = await ExamDocument.findAll({
        where: { exam_id: examId, document_type: "answer_key" }
    });
    return docs.find((doc) =>
        path.basename(doc.file_path || "").toLowerCase() === path.basename(keyPath).toLowerCase()
        || doc.original_name === path.basename(keyPath)
    ) || null;
};

// -------------------------------------------------
// MAIN
// -------------------------------------------------

const summary = [];

for (const entry of ENTRIES) {
    const [dir, yearDir, keyFile, type, examId, section] = entry;

    if (ONLY && ONLY !== examId) continue;

    const exam = await Exam.findByPk(examId);
    if (!exam) {
        console.log(`\n=== exam ${examId} NÃO EXISTE`);
        summary.push({ examId, title: "", status: "missing" });
        continue;
    }

    if (exam.status === "published") {
        console.log(`\n=== ${exam.title} (exam ${examId}) — PUBLICADO, intacto`);
        summary.push({ examId, title: exam.title, status: "published-skip" });
        continue;
    }

    const keyPath = PDF(`${dir}/${yearDir}/${keyFile}`);
    if (!fs.existsSync(keyPath)) {
        console.log(`\n=== ${exam.title} — gabarito em falta: ${keyPath}`);
        summary.push({ examId, title: exam.title, status: "missing-key" });
        continue;
    }

    const pdf = await PdfExtractionService.readPdf(keyPath);
    let answers = {};
    let blocks = new Map();
    let offset = 0;

    const { map, links } = await examQuestionMap(examId);
    const questionNumbers = [...map.keys()].sort((a, b) => a - b);

    if (type === "passei") {
        const parsed = parsePassei(pdf.text);
        answers = parsed.answers;
    } else if (type === "guia") {
        const parsed = parseGuia(pdf.text);
        answers = parsed.answers;
        blocks = parsed.blocks;
    } else if (type === "guia2022") {
        const parsed = parseGuia2022(pdf.text);
        answers = parsed.answers;
        blocks = parsed.blocks;
    } else if (type === "brochure") {
        const sections = parseBrochure(pdf.text);
        const picked = sections.get(section) || { answers: {}, blocks: new Map() };
        answers = picked.answers;
        blocks = picked.blocks;
    }

    // Para tipos sem texto de opção, aplica o deslocamento
    // global 41..80 -> 1..40 (ex.: Geografia II 2024).
    if (!blocks.size) {
        const shifted = shiftAnswers(answers, questionNumbers);
        answers = shifted.answers;
        offset = shifted.offset;
        for (const [n, letter] of Object.entries(answers)) {
            blocks.set(Number(n), { letter, text: null });
        }
    } else {
        // blocos com numeração 41..80 e exame 1..40
        const keys = [...blocks.keys()];
        if (keys.length && Math.min(...keys) >= 41 && Math.max(...questionNumbers) <= 40) {
            const shifted = new Map();
            for (const [n, block] of blocks) {
                if (Number(n) - 40 >= 1) shifted.set(Number(n) - 40, block);
            }
            blocks = shifted;
            offset = -40;
        }
    }

    const answerNumbers = [...blocks.keys()].sort((a, b) => a - b);
    const log = { textHits: 0, letterHits: 0, textOverrides: 0, overrides: [] };
    let wouldSet = 0;
    let already = 0;
    let missingLetter = [];
    let missingNumber = [];
    const changes = [];

    for (const n of answerNumbers) {
        const block = blocks.get(n);
        if (!block) continue;

        const item = map.get(n);
        if (!item) { missingNumber.push(n); continue; }

        const correct = (item.options || []).filter((o) => o.is_correct === true);

        const target = pickOption(item.options, block.letter, block.text, log);
        if (!target) { missingLetter.push(`${n}→${block.letter}`); continue; }

        if (correct.length === 1 && correct[0].id === target.id) {
            already++;
            continue;
        }

        wouldSet++;
        changes.push({ number: n, letter: target.option_letter, text: block.text });
    }

    console.log(`\n=== ${exam.title} (exam ${examId}, ${exam.status})`);
    console.log(`  ${type} | ${pdf.pages} pág. | ${answerNumbers.length} respostas [${answerNumbers[0] ?? "-"}-${answerNumbers[answerNumbers.length - 1] ?? "-"}]${offset ? ` offset ${offset}` : ""}`);
    console.log(`  questões=${questionNumbers.length} marcar=${wouldSet} já=${already} semLetra=${missingLetter.length} fora=${missingNumber.length}`);
    if (log.textHits) console.log(`  escolha por texto=${log.textHits} (letra diferente do gabarito em ${log.textOverrides}) | por letra=${log.letterHits}`);
    if (VERBOSE && log.overrides.length) {
        for (const o of log.overrides) {
            console.log(`   troca ${o.letter}->${o.chosen}: gab "${String(o.text).slice(0, 70)}" | BD "${String(o.optionText).slice(0, 70)}"`);
        }
    }
    if (missingLetter.length) console.log(`  letra/opção não encontrada: ${missingLetter.slice(0, 12).join(", ")}${missingLetter.length > 12 ? "..." : ""}`);
    if (missingNumber.length) console.log(`  sem questão na BD: ${missingNumber.slice(0, 12).join(", ")}${missingNumber.length > 12 ? "..." : ""}`);

    if (VERBOSE && changes.length) {
        for (const c of changes.slice(0, 8)) {
            const item = map.get(c.number);
            const t = (item.options || []).find((o) => String(o.option_letter).toUpperCase() === String(c.letter).toUpperCase());
            console.log(`   q${c.number} -> ${c.letter}) ${String(t?.option_text || "").slice(0, 60)} | gab: ${String(c.text || "").slice(0, 60)}`);
        }
    }

    summary.push({
        examId, title: exam.title, status: exam.status, type,
        parsed: answerNumbers.length, wouldSet, already,
        missingLetter: missingLetter.length, missingNumber: missingNumber.length,
        textHits: log.textHits, textOverrides: log.textOverrides
    });

    if (!APPLY) continue;

    // -------- aplica nas alternativas legacy --------
    let applied = 0;

    for (const n of answerNumbers) {
        const block = blocks.get(n);
        const item = map.get(n);
        if (!block || !item) continue;

        const target = pickOption(item.options, block.letter, block.text, { textHits: 0, letterHits: 0, textOverrides: 0, overrides: [] });
        if (!target) continue;

        let changed = false;
        for (const option of item.options) {
            const value = option.id === target.id;
            if (option.is_correct !== value) {
                option.is_correct = value;
                await option.save();
                changed = true;
            }
        }
        if (changed) applied++;
    }

    // -------- espelha nas extraídas --------
    const extractedAll = await ExtractedQuestion.findAll({
        where: { exam_id: examId },
        include: [{ model: ExtractedQuestionOption, as: "options" }]
    });

    for (const question of extractedAll) {
        const block = blocks.get(Number(question.question_number));
        if (!block) continue;

        const target = pickOption(question.options, block.letter, block.text, { textHits: 0, letterHits: 0, textOverrides: 0, overrides: [] });
        if (!target) continue;

        for (const option of question.options) {
            const value = option.id === target.id;
            if (option.is_correct !== value) {
                option.is_correct = value;
                await option.save();
            }
        }
    }

    // -------- documento do gabarito --------
    const destNameBase = `${Date.now()}-${(exam.title || "exame")
        .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
        .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")}`;

    let doc = await existingDocument(examId, keyPath);

    if (!doc) {
        let fileName = `${destNameBase}-gabarito.pdf`;
        if (type === "brochure") fileName = "brochura-fisica-resolucao-2013-2025.pdf";

        const destPath = path.join(UPDIR, fileName);
        if (!fs.existsSync(destPath)) fs.copyFileSync(keyPath, destPath);

        doc = await ExamDocument.create({
            exam_id: examId,
            file_name: fileName,
            original_name: path.basename(keyPath),
            file_path: path.relative(process.cwd(), destPath).split(path.sep).join("/"),
            file_type: "application/pdf",
            file_size: fs.statSync(destPath).size,
            pages: pdf.pages,
            document_type: "answer_key",
            parsed_answers: JSON.stringify(answers),
            status: "processed"
        });
    } else {
        await doc.update({
            parsed_answers: JSON.stringify(answers),
            pages: pdf.pages,
            status: "processed"
        });
    }

    console.log(`  APLICADO: ${applied} questões, doc ${doc.id}`);
}

console.log("\n========== RESUMO ==========");

let ok = 0, published = 0, missingKey = 0;
for (const r of summary) {
    if (r.status === "published-skip") {
        published++;
        console.log(`PUB  ${String(r.examId).padEnd(4)} ${(r.title || "").slice(0, 58).padEnd(58)} intacto`);
        continue;
    }
    if (r.status === "missing-key" || r.status === "missing") {
        missingKey++;
        console.log(`SEM  ${String(r.examId).padEnd(4)} ${(r.title || "").slice(0, 58).padEnd(58)} gabarito em falta`);
        continue;
    }
    ok++;
    console.log(
        `OK   ${String(r.examId).padEnd(4)} ${(r.title || "").slice(0, 58).padEnd(58)} ` +
        `gab=${String(r.parsed).padEnd(3)} marcar=${String(r.wouldSet).padEnd(3)} já=${String(r.already).padEnd(3)} ` +
        `texto=${String(r.textHits).padEnd(3)} trocas=${String(r.textOverrides).padEnd(2)} ` +
        `semLetra=${r.missingLetter} fora=${r.missingNumber}`
    );
}

console.log(`\n${summary.length} entradas | ${ok} processados | ${published} publicados intactos | ${missingKey} sem gabarito`);
console.log(APPLY ? "MODO: apply" : "MODO: dry-run (use --apply)");

await sequelize.close();
