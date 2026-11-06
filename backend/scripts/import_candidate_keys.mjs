// =====================================================
// GABARITOS — "Exames UPLOAD CANDIDO 23.10.2026"
//
// Lê os PDFs de gabarito da pasta do candidato e aplica
// as respostas aos exames que JÁ existem na base de
// dados (enunciados antigos em questions/question_options
// e enunciados novos em extracted_questions). Exames em
// falta seriam criados pelo pipeline normal; neste lote
// não há nenhum.
//
// Formatos reconhecidos:
//   passei   -> "1. ... Correta: D"
//   guia     -> "A) texto [CORRECTA]"
//   guia2022 -> "1. C. ..." ou "A. ..." (guias elapomoz)
//   brochure -> "Sol.:[C]" nas secções de Física 2013-2025
//
// Uso:
//   node scripts/import_candidate_keys.mjs            (dry-run)
//   node scripts/import_candidate_keys.mjs --apply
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

const PDF = (rel) => path.join(ROOT, rel);

// [subjectDir, yearDir, keyFile, keyType, examId, brochureSection|null]
const ENTRIES = [
    // ---------------- FÍSICA ----------------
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
    ["FISICA", "2025 - 2013", "BROCHURA-FISICA-RESOLUCAO-2.pdf", "brochure", 158, "2023-I"],
    ["FISICA", "2025 - 2013", "BROCHURA-FISICA-RESOLUCAO-2.pdf", "brochure", 160, "2023-II"],
    ["FISICA", "2025 - 2013", "BROCHURA-FISICA-RESOLUCAO-2.pdf", "brochure", 148, "2024-I"],
    ["FISICA", "2025 - 2013", "BROCHURA-FISICA-RESOLUCAO-2.pdf", "brochure", 159, "2024-II"],
    ["FISICA", "2025 - 2013", "BROCHURA-FISICA-RESOLUCAO-2.pdf", "brochure", 149, "2025-I"],
    ["FISICA", "2025 - 2013", "BROCHURA-FISICA-RESOLUCAO-2.pdf", "brochure", 150, "2025-II"],

    // ---------------- FRANCÊS ----------------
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

    // ---------------- GEOGRAFIA ----------------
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
    ["GEOGRAFIA", "2025", "Correcção do Exame de Admissão de Geografia II – UEM (2025) » Biblioteca Digital EduSkills.pdf", "eduskills", 191],

    // ---------------- HISTÓRIA ----------------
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
    ["HISTORIA", "2025", "Correcção do Exame de Admissão de História II – UEM (2025) » Biblioteca Digital EduSkills.pdf", "eduskills", 170],

    // ---------------- INGLÊS ----------------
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

const splitBlocks = (text) => {
    const blocks = new Map();
    let current = null;
    let buf = [];

    const flush = () => {
        if (current && buf.length) {
            const old = blocks.get(current) || "";
            blocks.set(current, (old + "\n" + buf.join("\n")).trim());
        }
        buf = [];
    };

    const lines = text.split("\n");

    // Alguns guias têm o número e a primeira opção na
    // mesma linha ("1. C. ..."): garante "N." isolado.
    const startPattern = /^(\d{1,3})\.(?:\s|$)/;

    for (const line of lines) {
        const trimmed = line.trim();
        const m = trimmed.match(startPattern);
        if (m) {
            const n = Number(m[1]);
            // Ignora numeração de página/ano solta e
            // números demasiado grandes.
            if (n >= 1 && n <= 120) {
                flush();
                current = n;
                buf.push(trimmed.replace(startPattern, ""));
                continue;
            }
        }
        if (current) buf.push(line);
    }
    flush();
    return blocks;
};

const uniqueLetters = (answers) => [...new Set(Object.values(answers))].sort();

const parsePassei = (text) => {
    const answers = {};
    const lines = text.split("\n");
    let current = null;

    for (const raw of lines) {
        const line = raw.trim();
        if (!line) continue;

        const start = line.match(/^(\d{1,3})\.(?:\s|$)/);
        if (start && Number(start[1]) >= 1 && Number(start[1]) <= 120) {
            current = Number(start[1]);
        }

        const correta = line.match(/Correta\s*:\s*([A-E])\b/i);
        if (correta && current) {
            if (!answers[current]) answers[current] = correta[1].toUpperCase();
            continue;
        }

        const resposta = line.match(/Resposta\s*:\s*([A-E])\b/i);
        if (resposta && current) {
            if (!answers[current]) answers[current] = resposta[1].toUpperCase();
        }
    }

    return answers;
};

const parseGuia = (text) => {
    const answers = {};
    for (const [n, block] of splitBlocks(text)) {
        const m = block.match(/([A-E])\)[\s\S]{0,500}?\[CORRECTA\]/i)
            || block.match(/\[CORRECTA\][\s\S]{0,80}?([A-E])\)/i);
        if (m) answers[n] = m[1].toUpperCase();
    }
    return answers;
};

const parseGuia2022 = (text) => {
    const answers = {};
    for (const [n, block] of splitBlocks(text)) {
        let m = block.match(/Resposta\s+Correta\s*:\s*([A-E])\b/i);
        if (!m) m = block.match(/^\s*([A-E])\.\s/m);
        if (!m) m = block.match(/op[çc][ãa]o\s+([A-E])\)/i);
        if (m) answers[n] = m[1].toUpperCase();
    }
    return answers;
};

// Brochura de Física: agrupa por ano e lê "Sol.:[X]".
//
// A numeração das questões na brochura é consecutiva
// (1..N ou 41..80 na Parte II), mas o texto da
// resolução contém linhas que começam por números
// (ex.: "3Kg", "10J") — só aceitamos um novo número
// quando é exactamente o seguinte, para não desalinhar.
const brochureCandidate = (line, nextLine = "", previousLine = "") => {
    const t = line.trim();

    if (/^\d{1,3}\.\s*$/.test(t)) return Number(t.slice(0, -1));

    // Número sozinho na linha (ex.: "11" antes do
    // enunciado). Só é questão se a linha seguinte for
    // texto de enunciado E a anterior fechar a questão
    // anterior ("Sol.:X") — expoentes e coeficientes
    // ("2" de "x2", "3" de "3Kg") não contam.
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
            const year = heading[1];
            const part = heading[2] ? `-${heading[2].toUpperCase()}` : "";
            current = year + part;
            continue;
        }
        if (current) buffer.push(line);
    }
    flush();

    const result = new Map();

    for (const [section, content] of sections) {
        const answers = {};
        let q = 0;

        const sectionLines = content.split("\n");

        for (let index = 0; index < sectionLines.length; index++) {
            const line = sectionLines[index];

            const nextLine = sectionLines
                .slice(index + 1, index + 4)
                .find((item) => item.trim()) || "";

            const previousLine = sectionLines
                .slice(0, index)
                .reverse()
                .find((item) => item.trim()) || "";

            const candidate = brochureCandidate(line, nextLine, previousLine);

            if (candidate !== null) {
                const first = q === 0 && (candidate === 1 || candidate === 41);
                if (first || candidate === q + 1) q = candidate;
            }

            for (const m of line.matchAll(/Sol\.?\s*:\s*\[?\s*([A-E])\b/gi)) {
                if (q && !answers[q]) answers[q] = m[1].toUpperCase();
            }
        }

        result.set(section, answers);
    }

    return result;
};

const parseKey = async (entry) => {
    const [dir, yearDir, keyFile, type] = entry;
    const keyPath = PDF(`${dir}/${yearDir}/${keyFile}`);

    if (!fs.existsSync(keyPath)) return { keyPath, type, answers: {}, pages: 0 };

    const { text, pages } = await PdfExtractionService.readPdf(keyPath);

    if (type === "passei") return { keyPath, type, text, pages, answers: parsePassei(text) };
    if (type === "guia") return { keyPath, type, text, pages, answers: parseGuia(text) };
    if (type === "guia2022") return { keyPath, type, text, pages, answers: parseGuia2022(text) };
    if (type === "eduskills") return { keyPath, type, text, pages, answers: {} };
    if (type === "brochure") {
        const sections = parseBrochure(text);
        return { keyPath, type, text, pages, answers: sections.get(entry[5]) || {}, sections };
    }

    return { keyPath, type, answers: {} };
};

// -------------------------------------------------
// ESTADO DAS QUESTÕES DO EXAME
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

const normalizeAnswers = (answers, questionNumbers) => {
    const nums = questionNumbers.slice().sort((a, b) => a - b);
    const keys = Object.keys(answers).map(Number).sort((a, b) => a - b);

    if (!keys.length || !nums.length) return { answers, offset: 0 };

    const overlap = keys.filter((n) => nums.includes(n)).length;
    const keyMin = keys[0];
    const examMin = nums[0];

    // Exames "Parte II" guardados como 1..40 mas
    // gabaritado como 41..80.
    if (overlap === 0 && keyMin >= 41 && examMin <= 10) {
        const shifted = {};
        for (const [n, letter] of Object.entries(answers)) {
            shifted[Number(n) - 40] = letter;
        }
        return { answers: shifted, offset: -40 };
    }

    // Exame guardado como 41..80 mas gabaritado 1..40.
    if (overlap === 0 && keyMin <= 10 && examMin >= 41) {
        const shifted = {};
        for (const [n, letter] of Object.entries(answers)) {
            shifted[Number(n) + 40] = letter;
        }
        return { answers: shifted, offset: 40 };
    }

    // Caso geral das "Partes II": o gabarito numera
    // 41..80 mas a BD guarda 1..40.
    if (keyMin >= 41 && nums[nums.length - 1] <= 40) {
        const shifted = {};
        for (const [n, letter] of Object.entries(answers)) {
            const value = Number(n) - 40;
            if (value >= 1) shifted[value] = letter;
        }
        return { answers: shifted, offset: -40 };
    }

    return { answers, offset: 0 };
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
// APLICAÇÃO
// -------------------------------------------------

const summary = [];

for (const entry of ENTRIES) {
    const [dir, yearDir, keyFile, type, examId, section] = entry;

    if (ONLY && ONLY !== examId) continue;

    const exam = await Exam.findByPk(examId);
    if (!exam) {
        console.log(`\n=== exam ${examId} (${dir}/${yearDir}) NÃO EXISTE`);
        summary.push({ examId, title: "", status: "missing", parsed: 0, applied: 0 });
        continue;
    }

    // Exames publicados já têm gabarito aplicado e estão
    // a receber alunos: não reescrever respostas em produção.
    if (exam.status === "published") {
        console.log(`\n=== ${exam.title} (exam ${examId}) — PUBLICADO, intacto`);
        summary.push({
            examId, title: exam.title, type, pages: 0, parsed: 0,
            keyRange: "-", offset: 0, questions: 0, matched: 0,
            already: 0, wouldSet: 0, missingLetter: [], missingNumber: [],
            status: "published-skip"
        });
        continue;
    }

    const parsed = await parseKey(entry);
    const { map, links, extracted } = await examQuestionMap(examId);
    const questionNumbers = [...map.keys()];

    const { answers, offset } = normalizeAnswers(parsed.answers, questionNumbers);
    const answerNumbers = Object.keys(answers).map(Number).sort((a, b) => a - b);

    let matched = 0;
    let missingNumber = [];
    let missingLetter = [];
    let already = 0;
    let wouldSet = 0;

    for (const n of questionNumbers) {
        const letter = answers[n];
        if (!letter) continue;

        const item = map.get(n);
        const correct = (item.options || []).filter((o) => o.is_correct === true);

        if (correct.length === 1 && String(correct[0].option_letter).toUpperCase() === letter) {
            already++;
            continue;
        }

        const target = (item.options || []).find(
            (o) => String(o.option_letter).toUpperCase() === letter
        );

        if (target) {
            matched++;
            wouldSet++;
        } else {
            missingLetter.push(`${n}→${letter}`);
        }
    }

    for (const n of answerNumbers) {
        if (!questionNumbers.includes(n)) missingNumber.push(n);
    }

    const report = {
        examId,
        title: exam.title,
        type,
        pages: parsed.pages,
        parsed: answerNumbers.length,
        keyRange: answerNumbers.length ? `${answerNumbers[0]}-${answerNumbers[answerNumbers.length - 1]}` : "-",
        offset,
        questions: questionNumbers.length,
        matched,
        already,
        wouldSet,
        missingLetter,
        missingNumber,
        status: exam.status
    };
    summary.push(report);

    console.log(`\n=== ${exam.title} (exam ${examId}, ${exam.status})`);
    console.log(`  gabarito: ${type} | ${parsed.pages} pág. | ${report.parsed} respostas [${report.keyRange}]${offset ? ` offset ${offset}` : ""}`);
    console.log(`  questões na BD: ${questionNumbers.length} | ${already} já correctas | ${wouldSet} a marcar | letras inexistentes: ${missingLetter.length} | fora da BD: ${missingNumber.length}`);

    if (missingLetter.length) console.log(`  letra sem alternativa: ${missingLetter.join(", ")}`);
    if (missingNumber.length) console.log(`  sem questão na BD: ${missingNumber.join(", ")}`);

    if (!APPLY) continue;
    if (!answerNumbers.length) {
        console.log("  sem respostas legíveis — nada aplicado");
        continue;
    }

    // -------- aplica às alternativas (legacy + extracted) --------
    let applied = 0;

    for (const n of questionNumbers) {
        const letter = answers[n];
        if (!letter) continue;

        const item = map.get(n);
        const target = (item.options || []).find(
            (o) => String(o.option_letter).toUpperCase() === letter
        );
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
        if (changed || item.source === "extracted") applied++;
    }

    // -------- espelha nas questões extraídas (revisão) --------
    const extractedAll = await ExtractedQuestion.findAll({
        where: { exam_id: examId },
        include: [{ model: ExtractedQuestionOption, as: "options" }]
    });

    for (const question of extractedAll) {
        const letter = answers[Number(question.question_number)];
        if (!letter) continue;

        const target = (question.options || []).find(
            (o) => String(o.option_letter).toUpperCase() === letter
        );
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

    let doc = await existingDocument(examId, parsed.keyPath);

    if (!doc) {
        let fileName = `${destNameBase}-gabarito.pdf`;

        // A brochura de Física cobre 16 exames: copia-se
        // uma só vez e todos os documentos apontam para ela.
        if (type === "brochure") {
            fileName = "brochura-fisica-resolucao-2013-2025.pdf";
        }

        const destPath = path.join(UPDIR, fileName);

        if (!fs.existsSync(destPath)) {
            fs.copyFileSync(parsed.keyPath, destPath);
        }

        doc = await ExamDocument.create({
            exam_id: examId,
            file_name: fileName,
            original_name: path.basename(parsed.keyPath),
            file_path: path.relative(process.cwd(), destPath).split(path.sep).join("/"),
            file_type: "application/pdf",
            file_size: fs.statSync(destPath).size,
            pages: parsed.pages,
            document_type: "answer_key",
            parsed_answers: JSON.stringify(answers),
            status: "processed"
        });
    } else {
        await doc.update({
            parsed_answers: JSON.stringify(answers),
            pages: parsed.pages,
            status: "processed"
        });
    }

    await exam.reload();

    console.log(`  APLICADO: ${applied} questões, doc ${doc.id}`);
}

// -------------------------------------------------
// RESUMO
// -------------------------------------------------

console.log("\n========== RESUMO ==========");

let ok = 0, empty = 0, missing = 0;

for (const r of summary) {
    if (r.status === "missing") { missing++; continue; }
    if (r.status === "published-skip") {
        console.log(`PUB  ${String(r.examId).padEnd(4)} ${(r.title || "").slice(0, 58).padEnd(58)} já publicado — intacto`);
        continue;
    }
    if (!r.parsed) empty++;

    const tag = r.parsed ? "OK " : "SEM";
    if (r.parsed) ok++;

    console.log(
        `${tag} ${String(r.examId).padEnd(4)} ${(r.title || "").slice(0, 58).padEnd(58)} ` +
        `gab=${String(r.parsed).padEnd(3)} [${r.keyRange}] q=${String(r.questions).padEnd(3)} ` +
        `marcar=${String(r.wouldSet).padEnd(3)} já=${String(r.already).padEnd(3)} ` +
        `semLetra=${r.missingLetter.length} fora=${r.missingNumber.length}`
    );
}

console.log(`\n${summary.length} entradas | ${ok} com gabarito | ${empty} sem respostas legíveis | ${missing} exame inexistente`);
console.log(APPLY ? "MODO: apply" : "MODO: dry-run (use --apply para gravar)");

await sequelize.close();
