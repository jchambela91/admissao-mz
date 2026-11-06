// =====================================================
// GABARITOS — pasta "Exames UPLOAD CANDIDO 23.10.2026"
//
// Aplica os gabaritos (Passei, guias, brochura de Física
// e resoluções de 2026) às questões já existentes na BD.
// Quando o gabarito traz o texto da opção correcta, a
// alternativa é escolhida por semelhança de texto; caso
// contrário, usa-se a letra.
//
// Uso:
//   node scripts/import_folder_2026_keys.mjs            (dry-run)
//   node scripts/import_folder_2026_keys.mjs --apply
//   node scripts/import_folder_2026_keys.mjs --only=148 --verbose
// =====================================================

import "dotenv/config";
import fs from "fs";
import path from "path";
import { execFileSync } from "child_process";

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
const VERBOSE = process.argv.includes("--verbose");
const ONLY = Number((process.argv.find((a) => a.startsWith("--only=")) || "").split("=")[1]) || 0;

const P = (rel) => path.join(ROOT, rel);
const PY = path.resolve(".venv-ocr/Scripts/python.exe");
const EDUSKILLS = path.resolve("scripts/extract_eduskills_keys.py");

// [examId, ficheiro, tipo, secção|null]
const BROCHURE = "FISICA/2025 - 2013/BROCHURA-FISICA-RESOLUCAO-2.pdf";

const ENTRIES = [
    // ---------------- FÍSICA ----------------
    [531, "FISICA/2004/Passei! — Preparação para exames em Moçambique.pdf", "passei"],
    [521, "FISICA/2005/Passei! — Preparação para exames em Moçambique.pdf", "passei"],
    [517, "FISICA/2006/Passei! — Preparação para exames em Moçambique.pdf", "passei"],
    [511, "FISICA/2007/Física_2007_Normal.pdf", "passei"],
    [502, "FISICA/2008/Física_2008_Normal.pdf", "passei"],
    [484, "FISICA/2010/Passei! — Preparação para exames em Moçambique.pdf", "passei"],
    [469, "FISICA/2011/Passei! — Preparação para exames em Moçambique.pdf", "passei"],
    [453, BROCHURE, "brochure", "2013"],
    [434, BROCHURE, "brochure", "2014"],
    [405, BROCHURE, "brochure", "2016"],
    [141, BROCHURE, "brochure", "2022-I"],
    [142, BROCHURE, "brochure", "2022-II"],
    [158, BROCHURE, "brochure", "2023-II"],
    [160, BROCHURE, "brochure", "2023-I"],
    [148, BROCHURE, "brochure", "2024-I"],
    [159, BROCHURE, "brochure", "2024-II"],
    [150, BROCHURE, "brochure", "2025-I"],
    [149, null, "clear"],

    // ---------------- FRANCÊS ----------------
    [529, "FRANCES/2004/41_Ensino_Superior_UEM_Francês_2004_Normal.pdf", "guia"],
    [519, "FRANCES/2005/901fe9f6-67f0-47da-adca-76b54a886187.pdf", "guia"],
    [507, "FRANCES/2007/98_Ensino_Superior_UEM_Francês_2007_Normal.pdf", "guia"],
    [448, "FRANCES/2013/38c61570-dfd8-459e-80bc-4548e27922ab.pdf", "guia"],
    [431, "FRANCES/2014/2dc30df9-1a9a-4a3e-a9af-e4c74ac72d18.pdf", "guia"],
    [389, "FRANCES/2016/Passei! — Preparação para exames em Moçambique.pdf", "passei"],
    [364, "FRANCES/2017/Passei! — Preparação para exames em Moçambique.pdf", "passei"],
    [345, "FRANCES/2018/Passei! — Preparação para exames em Moçambique.pdf", "passei"],
    [317, "FRANCES/2019/Passei! — Preparação para exames em Moçambique.pdf", "passei"],
    [303, "FRANCES/2020/Passei! — Preparação para exames em Moçambique.pdf", "passei"],
    [279, "FRANCES/2021/Passei! — Preparação para exames em Moçambique.pdf", "passei"],
    [254, "FRANCES/2022/Passei! — Preparação para exames em Moçambique.pdf", "passei"],
    [221, "FRANCES/2023/Passei! — Preparação para exames em Moçambique.pdf", "passei"],
    [199, "FRANCES/2024/Resolucao Frances 2024.pdf", "passei"],
    [171, "FRANCES/2025/Francês - UEM 2025.pdf", "guia"],

    // ---------------- GEOGRAFIA ----------------
    [530, "GEOGRAFIA/2004/Passei! — Preparação para exames em Moçambique.pdf", "passei"],
    [526, "GEOGRAFIA/2005/Passei! — Preparação para exames em Moçambique.pdf", "passei"],
    [518, "GEOGRAFIA/2006/Passei! — Preparação para exames em Moçambique.pdf", "passei"],
    [513, "GEOGRAFIA/2007/Passei! — Preparação para exames em Moçambique.pdf", "passei"],
    [503, "GEOGRAFIA/2008/Passei! — Preparação para exames em Moçambique.pdf", "passei"],
    [457, "GEOGRAFIA/2013/Passei! — Preparação para exames em Moçambique.pdf", "passei"],
    [441, "GEOGRAFIA/2014/Passei! — Preparação para exames em Moçambique.pdf", "passei"],
    [410, "GEOGRAFIA/2016/Passei! — Preparação para exames em Moçambique.pdf", "passei"],
    [380, "GEOGRAFIA/2017/Passei! — Preparação para exames em Moçambique.pdf", "passei"],
    [363, "GEOGRAFIA/2018/Passei! — Preparação para exames em Moçambique.pdf", "passei"],
    [340, "GEOGRAFIA/2019/Passei! — Preparação para exames em Moçambique.pdf", "passei"],
    [314, "GEOGRAFIA/2020/Passei! — Preparação para exames em Moçambique.pdf", "passei"],
    [298, "GEOGRAFIA/2021/Passei! — Preparação para exames em Moçambique.pdf", "passei"],
    [273, "GEOGRAFIA/2022/UEM_2022_Guia_Geografia_I.pdf", "numbered"],
    [274, "GEOGRAFIA/2022/UEM_2022_Guia_Geografia_II.pdf", "numbered"],
    [216, "GEOGRAFIA/2024/Geografia-I-R1.pdf", "passei"],
    [214, "GEOGRAFIA/2024/Geografia-II-R2.pdf", "passei"],
    [190, "GEOGRAFIA/2025/Geografia I - UEM 2025 (I).pdf", "guia"],
    [191, "GEOGRAFIA/2025/Correcção do Exame de Admissão de Geografia II – UEM (2025) » Biblioteca Digital EduSkills.pdf", "eduskills"],
    [244, "GEOGRAFIA/2023/923_Ensino_Superior_UEM_Geografia_I_2023_I.pdf", "passei"],
    [245, "GEOGRAFIA/2023/924_Ensino_Superior_UEM_Geografia_II_2023_II.pdf", "passei"],

    // ---------------- HISTÓRIA ----------------
    [520, "HISTORIA/2005/Passei! — Preparação para exames em Moçambique.pdf", "passei"],
    [514, "HISTORIA/2006/Passei! — Preparação para exames em Moçambique.pdf", "passei"],
    [506, "HISTORIA/2007/Passei! — Preparação para exames em Moçambique.pdf", "passei"],
    [497, "HISTORIA/2008/Passei! — Preparação para exames em Moçambique.pdf", "passei"],
    [443, "HISTORIA/2013/Passei! — Preparação para exames em Moçambique.pdf", "passei"],
    [428, "HISTORIA/2014/Passei! — Preparação para exames em Moçambique.pdf", "passei"],
    [388, "HISTORIA/2016/Passei! — Preparação para exames em Moçambique.pdf", "passei"],
    [367, "HISTORIA/2017/Passei! — Preparação para exames em Moçambique.pdf", "passei"],
    [343, "HISTORIA/2018/Passei! — Preparação para exames em Moçambique.pdf", "passei"],
    [319, "HISTORIA/2019/Passei! — Preparação para exames em Moçambique.pdf", "passei"],
    [301, "HISTORIA/2020/Passei! — Preparação para exames em Moçambique.pdf", "passei"],
    [252, "HISTORIA/2022/UEM_2022_Guia_Historia_I.pdf", "numbered"],
    [250, "HISTORIA/2022/UEM_2022_Guia_Historia_II.pdf", "passei"],
    [225, "HISTORIA/2023/88_Ensino_Superior_UEM_História_I_2023_I.pdf", "passei"],
    [224, "HISTORIA/2023/88_Ensino_Superior_UEM_História_I_2023_II.pdf", "passei"],
    [195, "HISTORIA/2024/História I Resposta.pdf", "guia"],
    [196, "HISTORIA/2024/História II Resposta.pdf", "passei"],
    [169, "HISTORIA/2025/História I - UEM 2025 (I).pdf", "guia"],
    [170, "HISTORIA/2025/Correcção do Exame de Admissão de História II – UEM (2025) » Biblioteca Digital EduSkills.pdf", "eduskills"],

    // ---------------- INGLÊS ----------------
    [528, "INGLES_new/2004/Passei! — Preparação para exames em Moçambique.pdf", "passei"],
    [524, "INGLES_new/2005/Passei! — Preparação para exames em Moçambique.pdf", "passei"],
    [515, "INGLES_new/2006/Passei! — Preparação para exames em Moçambique.pdf", "passei"],
    [508, "INGLES_new/2007/Passei! — Preparação para exames em Moçambique.pdf", "passei"],
    [444, "INGLES_new/2013/Passei! — Preparação para exames em Moçambique.pdf", "passei"],
    [365, "INGLES_new/2017/Passei! — Preparação para exames em Moçambique.pdf", "passei"],
    [344, "INGLES_new/2018/Passei! — Preparação para exames em Moçambique.pdf", "passei"],
    [315, "INGLES_new/2019/Passei! — Preparação para exames em Moçambique.pdf", "passei"],
    [302, "INGLES_new/2020/Passei! — Preparação para exames em Moçambique.pdf", "passei"],
    [277, "INGLES_new/2021/Passei! — Preparação para exames em Moçambique.pdf", "passei"],
    [253, "INGLES_new/2022/Passei! — Preparação para exames em Moçambique.pdf", "passei"],
    [219, "INGLES_new/2023/Passei! — Preparação para exames em Moçambique.pdf", "passei"],
    [198, "INGLES_new/2024/Passei! — Preparação para exames em Moçambique.pdf", "passei"]
];

// -------------------------------------------------
// TEXTO
// -------------------------------------------------

const cleanText = (value) => String(value || "").replace(/\s+/g, " ").trim();

const SUPERSCRIPTS = {
    "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4",
    "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9",
    "⁻": "-", "⁺": "+"
};

const normalize = (value) => String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺]/g, (c) => SUPERSCRIPTS[c] || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");

const bigrams = (value) => {
    const out = new Set();
    const text = normalize(value);
    for (let i = 0; i < text.length - 1; i++) out.add(text.slice(i, i + 2));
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

const numericBlocks = (text, max = 120) => {
    const blocks = new Map();
    let current = null;
    let buffer = [];

    const flush = () => {
        if (current) {
            const previous = blocks.get(current) || "";
            blocks.set(current, (previous + "\n" + buffer.join("\n")).trim());
        }
        buffer = [];
    };

    for (const raw of text.split("\n")) {
        const line = raw.trim();
        const match = line.match(/^(\d{1,3})\.(?:\s|$)/);
        if (match && Number(match[1]) >= 1 && Number(match[1]) <= max) {
            flush();
            current = Number(match[1]);
            buffer.push(line.replace(/^(\d{1,3})\.(?:\s|$)/, ""));
            continue;
        }
        if (current) buffer.push(raw);
    }
    flush();
    return blocks;
};

// -------------------------------------------------
// PARSERS
// -------------------------------------------------

const parsePassei = (text) => {
    const answers = new Map();
    let current = null;

    for (const raw of text.split("\n")) {
        const line = raw.trim();
        if (!line) continue;

        const both = line.match(/Pergunta\s+(\d{1,3})\s*Resposta\s*:\s*([A-E])\b/i);
        if (both) {
            answers.set(Number(both[1]), { letter: both[2].toUpperCase(), text: null });
            current = Number(both[1]);
            continue;
        }

        const start = line.match(/^(?:Pergunta\s+)?(\d{1,3})\.(?:\s|$)/i);
        if (start && Number(start[1]) >= 1 && Number(start[1]) <= 120) {
            current = Number(start[1]);
        }

        const header = line.match(/^Pergunta\s+(\d{1,3})\b/i);
        if (header) {
            current = Number(header[1]);
            continue;
        }

        const correct = line.match(/Correta\s*:\s*([A-E])\b/i);
        if (correct && current && !answers.has(current)) {
            answers.set(current, { letter: correct[1].toUpperCase(), text: null });
            continue;
        }

        const response = line.match(/Resposta\s*:\s*([A-E])\b/i);
        if (response && current && !answers.has(current)) {
            answers.set(current, { letter: response[1].toUpperCase(), text: null });
        }
    }

    return answers;
};

const parseGuia = (text) => {
    const answers = new Map();

    for (const [number, block] of numericBlocks(text)) {
        let letter = null;
        let answerText = null;

        const withParen = block.match(/\[CORRECTA\]\s*([A-E])\)\s*([^\n]*)/i);
        if (withParen) {
            letter = withParen[1].toUpperCase();
            answerText = withParen[2];
        }

        if (!letter) {
            const plain = block.match(/\[CORRECTA\]\s*([A-E])\b\s*[).:]?\s*([^\n]*)/i);
            if (plain) {
                letter = plain[1].toUpperCase();
                answerText = plain[2];
            }
        }

        if (!letter) continue;

        answerText = cleanText(answerText);
        answers.set(number, { letter, text: answerText || null });
    }

    return answers;
};

const parseNumbered = (text) => {
    const answers = new Map();

    for (const [number, block] of numericBlocks(text)) {
        let letter = null;
        let answerText = null;

        for (const raw of block.split("\n")) {
            const line = raw.trim();
            if (!line) continue;
            const match = line.match(/^([A-E])[.)]\s*(.*)$/);
            if (match) {
                letter = match[1].toUpperCase();
                answerText = match[2];
                break;
            }
        }

        if (!letter) {
            // Alguns guias têm "1.  C. texto" na mesma linha.
            const inline = block.match(/^([A-E])[.)]\s*(.*)$/);
            if (inline) {
                letter = inline[1].toUpperCase();
                answerText = inline[2];
            }
        }

        if (!letter) {
            // Resposta escrita no meio da frase: "... são: B. Carvão"
            // ou "a resposta correcta é a opção C) Vale do Rift".
            const explicit = block.match(
                /(?:op[çc][ãa]o|alternativa|resposta\s+corr(?:e|eta)|corr(?:e|eta)ta\s+[ée])\s*:?\s*([A-E])\s*[).:]/i
            );
            if (explicit) {
                letter = explicit[1].toUpperCase();
                answerText = block.slice(explicit.index + explicit[0].length);
            }
        }

        if (!letter) {
            const end = block.search(/Explica[çc][ãa]o\s*:/i);
            const region = end > 0 ? block.slice(0, end) : block;
            const markers = [...region.matchAll(/(?:^|\s)([A-E])[.)]\s+/g)];
            const last = markers[markers.length - 1];
            if (last) {
                letter = last[1].toUpperCase();
                answerText = region.slice(last.index + last[0].length);
            }
        }

        if (!letter) continue;
        answers.set(number, { letter, text: cleanText(answerText) || null });
    }

    return answers;
};

const brochureCandidate = (line, nextLine = "", previousLine = "") => {
    const text = line.trim();

    if (/^\d{1,3}\.\s*$/.test(text)) return Number(text.slice(0, -1));

    if (/^\d{1,3}\s*$/.test(text)) {
        const next = String(nextLine || "").trim();
        const previous = String(previousLine || "").trim();
        const afterAnswer = /Sol\.?\s*:/i.test(previous)
            || /Examedeadmiss[ãa]odeF[íi]sicaDAUP[áa]gina/i.test(previous);
        if (afterAnswer && /^[A-ZÀ-ÖØ-Þ][^\n]{7,}/.test(next)) return Number(text);
        return null;
    }

    const dotted = text.match(/^(\d{1,3})\s*\.\s*[A-ZÀ-ÖØ-Þ]/);
    if (dotted) return Number(dotted[1]);

    const glued = text.match(/^(\d{1,3})[A-ZÀ-ÖØ-Þ]/);
    if (glued) return Number(glued[1]);

    return null;
};

const brochureAnswerText = (block, letter) => {
    const cleaned = cleanText(block);
    const end = cleaned.search(/Dados|Resolu[çc][ãa]o|Sol\./i);
    const region = end > 0 ? cleaned.slice(0, end) : cleaned;

    let start = -1;
    for (const match of region.matchAll(/([A-E])\.\s*/g)) {
        if (match[1] !== "A") continue;
        if (/B\.\s*/.test(region.slice(match.index + match[0].length))) start = match.index;
    }

    const options = start >= 0 ? region.slice(start) : region;
    const markers = [...options.matchAll(/([A-E])\.\s*/g)];

    for (let i = 0; i < markers.length; i++) {
        if (markers[i][1] !== letter) continue;
        const next = markers.slice(i + 1).find((m) => m.index > markers[i].index);
        const text = options.slice(
            markers[i].index + markers[i][0].length,
            next ? next.index : options.length
        );
        if (text.trim()) return cleanText(text);
    }

    return null;
};

const parseBrochure = async (file, cache) => {
    if (cache.has(file)) return cache.get(file);

    const { text } = await PdfExtractionService.readPdf(file);
    const heading = /Resolu[çc][ãa]odoExamedeAdmiss[ãa]ode(20\d{2})(?:[–-](I{1,3}))?/gi;
    const found = [...text.matchAll(heading)].map((match) => ({
        index: match.index,
        label: match[1] + (match[2] ? `-${match[2].toUpperCase()}` : "")
    }));

    // A brochura tem um índice no início; a última ocorrência
    // de cada título é a secção real.
    const body = new Map();
    for (const item of found) body.set(item.label, item.index);

    const ordered = [...body.entries()]
        .map(([label, index]) => ({ label, index }))
        .sort((a, b) => a.index - b.index);

    const sections = new Map();

    for (let i = 0; i < ordered.length; i++) {
        const { label, index } = ordered[i];
        const end = i + 1 < ordered.length ? ordered[i + 1].index : text.length;
        const content = text.slice(index, end);
        const lines = content.split("\n");

        const blocks = new Map();
        let current = 0;
        let buffer = [];

        const flush = () => {
            if (current) blocks.set(current, buffer.join("\n"));
            buffer = [];
        };

        for (let lineIndex = 0; lineIndex < lines.length; lineIndex++) {
            const line = lines[lineIndex];
            const next = lines.slice(lineIndex + 1, lineIndex + 4).find((item) => item.trim()) || "";
            const previous = lines.slice(0, lineIndex).reverse().find((item) => item.trim()) || "";
            const candidate = brochureCandidate(line, next, previous);

            if (candidate !== null) {
                const first = current === 0 && (candidate === 1 || candidate === 41);
                if (first || candidate === current + 1) {
                    flush();
                    current = candidate;
                }
            }

            if (current) buffer.push(line);
        }
        flush();

        const answers = new Map();
        for (const [number, block] of blocks) {
            const solution = block.match(/Sol\.?\s*:\s*\[?\s*([A-E])\b/i);
            if (!solution) continue;
            const letter = solution[1].toUpperCase();
            answers.set(number, {
                letter,
                text: brochureAnswerText(block, letter)
            });
        }

        sections.set(label, answers);
    }

    cache.set(file, sections);
    return sections;
};

// -------------------------------------------------
// APLICAÇÃO
// -------------------------------------------------

const chooseOption = (options, answer, log) => {
    if (!options?.length) return null;

    const letter = String(answer.letter || "").toUpperCase();

    if (answer.text && normalize(answer.text).length >= 3) {
        const scored = options
            .filter((option) => option.option_text)
            .map((option) => ({ option, score: dice(answer.text, option.option_text) }))
            .sort((a, b) => b.score - a.score);

        const best = scored[0];
        const second = scored[1];
        const margin = best ? best.score - (second?.score || 0) : 0;

        if (best && best.score >= 0.62 && margin >= 0.08) {
            log.textHits++;
            const chosen = String(best.option.option_letter).toUpperCase();
            if (chosen !== letter) {
                log.overrides++;
                log.examples.push({
                    letter,
                    chosen,
                    keyText: answer.text,
                    optionText: best.option.option_text
                });
            }
            return best.option;
        }
    }

    log.letterHits++;
    return options.find((option) => String(option.option_letter).toUpperCase() === letter) || null;
};

const setCorrect = async (options, target) => {
    let changed = 0;
    for (const option of options) {
        const value = target ? option.id === target.id : false;
        if (option.is_correct !== value) {
            option.is_correct = value;
            await option.save();
            changed++;
        }
    }
    return changed;
};

const parsedAnswersObject = (answers) =>
    Object.fromEntries([...answers].map(([number, answer]) => [number, answer.letter]));

const cache = new Map();
const summary = [];

for (const [examId, relative, kind, section] of ENTRIES) {
    if (ONLY && ONLY !== examId) continue;

    const exam = await Exam.findByPk(examId);
    if (!exam) {
        summary.push({ examId, title: `(exame ${examId} inexistente)`, status: "missing" });
        continue;
    }

    if (exam.status === "published") {
        summary.push({ examId, title: exam.title, status: "published" });
        continue;
    }

    let answers = new Map();

    if (kind === "clear") {
        answers = new Map();
    } else {
        const file = P(relative);
        if (!fs.existsSync(file)) {
            summary.push({ examId, title: exam.title, status: "missing-key", note: file });
            continue;
        }

        if (kind === "brochure") {
            const sections = await parseBrochure(file, cache);
            answers = sections.get(section) || new Map();
        } else {
            let pdf = cache.get(file);
            if (!pdf) {
                pdf = await PdfExtractionService.readPdf(file);
                cache.set(file, pdf);
            }

            if (kind === "passei") answers = parsePassei(pdf.text);
            else if (kind === "guia") answers = parseGuia(pdf.text);
            else if (kind === "numbered") answers = parseNumbered(pdf.text);
            else if (kind === "eduskills") {
                const raw = execFileSync(PY, [EDUSKILLS, file], { encoding: "utf8" });
                const parsed = JSON.parse(raw.trim().split("\n").pop());
                answers = new Map(
                    Object.entries(parsed.answers || {}).map(([number, letter]) => [
                        Number(number),
                        { letter, text: null }
                    ])
                );
            }
        }
    }

    // Algumas secções da brochura numeram de 41 a 80
    // (ex.: Física I 2023 dentro da secção 2023-II).
    const legacyNumbers = await ExamQuestion.findAll({
        where: { exam_id: examId },
        attributes: ["question_number"]
    });
    const maxLegacy = legacyNumbers.length
        ? Math.max(...legacyNumbers.map((item) => Number(item.question_number)))
        : 0;
    const answerNumbers = [...answers.keys()];

    if (answerNumbers.length && Math.min(...answerNumbers) >= 41 && maxLegacy > 0 && maxLegacy <= 40) {
        const shifted = new Map();
        for (const [number, answer] of answers) {
            const value = Number(number) - 40;
            if (value >= 1) shifted.set(value, answer);
        }
        answers = shifted;
    }

    const legacy = await ExamQuestion.findAll({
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

    const log = { textHits: 0, letterHits: 0, overrides: 0, examples: [] };
    const legacyChanges = [];
    const extractedChanges = [];
    let already = 0;
    let unanswered = 0;

    if (kind === "clear") {
        // O clear é tratado em bloco mais abaixo.
    } else {
        for (const [number, answer] of [...answers].sort((a, b) => a[0] - b[0])) {
            const link = legacy.find((item) => Number(item.question_number) === number);
            if (link) {
                const options = link.question?.options || [];
                const target = chooseOption(options, answer, log);
                if (target) {
                    const current = options.filter((option) => option.is_correct === true);
                    if (current.length === 1 && current[0].id === target.id) already++;
                    else legacyChanges.push({ options, target });
                } else {
                    unanswered++;
                }
            }

            const question = extracted.find((item) => Number(item.question_number) === number);
            if (question) {
                const options = question.options || [];
                const target = chooseOption(options, answer, log);
                if (target) {
                    const current = options.filter((option) => option.is_correct === true);
                    if (!(current.length === 1 && current[0].id === target.id)) {
                        extractedChanges.push({ options, target });
                    }
                }
            }
        }
    }

    console.log(`\n=== ${exam.title} (exam ${examId}, ${exam.status})`);
    console.log(
        `  ${kind}${section ? ` ${section}` : ""} | respostas=${answers.size} | ` +
        `legacy=${legacy.length} extraídas=${extracted.length} | ` +
        `texto=${log.textHits} letra=${log.letterHits} já=${already} sem-opção=${unanswered}`
    );
    if (log.examples.length && VERBOSE) {
        for (const example of log.examples.slice(0, 6)) {
            console.log(
                `   ${example.letter}->${example.chosen}: gab "${String(example.keyText).slice(0, 60)}" | ` +
                `BD "${String(example.optionText).slice(0, 60)}"`
            );
        }
    }

    summary.push({
        examId,
        title: exam.title,
        status: "ok",
        kind,
        answers: answers.size,
        legacy: legacy.length,
        extracted: extracted.length,
        legacyChanges: legacyChanges.length,
        extractedChanges: extractedChanges.length,
        textHits: log.textHits,
        overrides: log.overrides,
        unanswered
    });

    if (!APPLY) continue;

    for (const change of legacyChanges) {
        await setCorrect(change.options, change.target);
    }

    if (kind === "clear") {
        for (const link of legacy) {
            await setCorrect(link.question?.options || [], null);
        }
        for (const question of extracted) {
            await setCorrect(question.options || [], null);
        }
    } else {
        for (const change of extractedChanges) {
            await setCorrect(change.options, change.target);
        }
    }

    // Documento do gabarito
    if (kind === "clear") {
        await ExamDocument.destroy({
            where: { exam_id: examId, document_type: "answer_key" }
        });
    } else {
        const file = P(relative);
        const original = path.basename(file);
        let document = await ExamDocument.findOne({
            where: { exam_id: examId, document_type: "answer_key", original_name: original }
        });

        if (!document) {
            const base = (exam.title || `exame-${examId}`)
                .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
                .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
            const fileName = kind === "brochure"
                ? "brochura-fisica-resolucao-2013-2025.pdf"
                : `${Date.now()}-${base}-gabarito.pdf`;
            const destination = path.join(UPDIR, fileName);

            if (!fs.existsSync(destination)) fs.copyFileSync(file, destination);

            document = await ExamDocument.create({
                exam_id: examId,
                file_name: fileName,
                original_name: original,
                file_path: path.relative(process.cwd(), destination).split(path.sep).join("/"),
                file_type: "application/pdf",
                file_size: fs.statSync(destination).size,
                pages: cache.get(file)?.pages || null,
                document_type: "answer_key",
                parsed_answers: JSON.stringify(parsedAnswersObject(answers)),
                status: "processed"
            });
        } else {
            await document.update({
                parsed_answers: JSON.stringify(parsedAnswersObject(answers)),
                status: "processed"
            });
        }
    }

    console.log(
        `  APLICADO: legacy ${legacyChanges.length} | extraídas ${extractedChanges.length}` +
        (kind === "clear" ? " | respostas limpas" : "")
    );
}

console.log("\n========== RESUMO ==========");
for (const item of summary) {
    if (item.status === "ok") {
        console.log(
            `OK   ${String(item.examId).padEnd(4)} ${String(item.title).slice(0, 52).padEnd(52)} ` +
            `gab=${String(item.answers).padEnd(3)} legacy=${String(item.legacyChanges).padEnd(3)} ` +
            `extr=${String(item.extractedChanges).padEnd(3)} texto=${String(item.textHits).padEnd(3)} ` +
            `trocas=${String(item.overrides).padEnd(2)} semOp=${item.unanswered}`
        );
    } else {
        console.log(`${item.status.toUpperCase().padEnd(8)} ${String(item.examId).padEnd(4)} ${item.title}`);
    }
}

console.log(`\n${summary.length} entradas`);
console.log(APPLY ? "MODO: apply" : "MODO: dry-run (use --apply)");

await sequelize.close();
