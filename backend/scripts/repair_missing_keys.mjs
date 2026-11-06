// =====================================================
// REPARAR GABARITOS INCOMPLETOS (faltam poucas respostas)
//
// Para cada questão sem gabarito, procura no PDF de origem
// o bloco cujo enunciado mais se parece com o enunciado da
// base e lê a resposta desse bloco ("Sol.:C", "Resposta: B",
// "Correta: A", "Resposta C").
//
// Só aplica quando a semelhança é alta e há margem clara
// sobre o segundo melhor candidato.
//
// Uso:
//   node scripts/repair_missing_keys.mjs           (dry-run)
//   node scripts/repair_missing_keys.mjs --apply
// =====================================================

import "dotenv/config";
import fs from "fs";
import path from "path";

import {
    sequelize,
    ExamQuestion,
    Question,
    QuestionOption,
    ExtractedQuestion,
    ExtractedQuestionOption,
    ExamDocument
} from "../src/models/index.js";

import PdfExtractionService from "../src/services/pdfExtractionService.js";

const APPLY = process.argv.includes("--apply");
const VERBOSE = process.argv.includes("--verbose");

const ROOT = String.raw`D:\Admissao MZ\Exames\Exames UPLOAD CANDIDO 23.10.2026`;
const RESPOSTAS = String.raw`D:\Admissao MZ\Exames\Respostas`;
const BROCHURE = "FISICA/2025 - 2013/BROCHURA-FISICA-RESOLUCAO-2.pdf";
const BIO = path.join(RESPOSTAS, "Brochura-de-exames-resolvidos_UEM_Biologia_2013-2025.pdf");
const QUI = path.join(RESPOSTAS, "Brochura_QUIMICA_2025.pdf");

// exame -> fonte (null = brochura de Física)
const SOURCES = {
    450: [BIO, "bio", "2013"],
    430: [BIO, "bio", "2014"],
    409: [BIO, "bio", "2016"],
    256: [BIO, "bio", "2022-I"],
    255: [BIO, "bio", "2022-II"],
    258: [BIO, "bio", "2022-III"],
    226: [BIO, "bio", "2023-I"],
    228: [BIO, "bio", "2023-II"],
    200: [BIO, "bio", "2024-I"],
    201: [BIO, "bio", "2024-II"],
    174: [BIO, "bio", "2025-I"],
    175: [BIO, "bio", "2025-II"],
    176: [BIO, "bio", "2025-III"],

    451: [QUI, "qui", "2013"],
    432: [QUI, "qui", "2014"],
    140: [QUI, "qui", "2017"],
    350: [QUI, "qui", "2018"],
    146: [QUI, "qui", "2022-I"],
    147: [QUI, "qui", "2022-II"],
    246: [QUI, "qui", "2023-I"],
    157: [QUI, "qui", "2023-II"],
    164: [QUI, "qui", "2024-I"],
    156: [QUI, "qui", "2024-II"],
    155: [QUI, "qui", "2025-I"],
    194: [QUI, "qui", "2025-II"],

    453: [BROCHURE, "brochure", "2013"],
    158: [BROCHURE, "brochure", "2023-II"],
    148: [BROCHURE, "brochure", "2024-I"],
    159: [BROCHURE, "brochure", "2024-II"],
    150: [BROCHURE, "brochure", "2025-I"],

    431: ["FRANCES/2014/2dc30df9-1a9a-4a3e-a9af-e4c74ac72d18.pdf", "text"],
    345: ["FRANCES/2018/Passei! — Preparação para exames em Moçambique.pdf", "text"],
    199: ["FRANCES/2024/Resolucao Frances 2024.pdf", "text"],
    529: ["FRANCES/2004/41_Ensino_Superior_UEM_Francês_2004_Normal.pdf", "text"],
    364: ["FRANCES/2017/Passei! — Preparação para exames em Moçambique.pdf", "text"],

    380: ["GEOGRAFIA/2017/Passei! — Preparação para exames em Moçambique.pdf", "text"],
    363: ["GEOGRAFIA/2018/Passei! — Preparação para exames em Moçambique.pdf", "text"],
    298: ["GEOGRAFIA/2021/Passei! — Preparação para exames em Moçambique.pdf", "text"],
    216: ["GEOGRAFIA/2024/Geografia-I-R1.pdf", "text"],
    190: ["GEOGRAFIA/2025/Geografia I - UEM 2025 (I).pdf", "text"],
    518: ["GEOGRAFIA/2006/Passei! — Preparação para exames em Moçambique.pdf", "text"],
    457: ["GEOGRAFIA/2013/Passei! — Preparação para exames em Moçambique.pdf", "text"],
    340: ["GEOGRAFIA/2019/Passei! — Preparação para exames em Moçambique.pdf", "text"],
    191: ["GEOGRAFIA/2025/Correcção do Exame de Admissão de Geografia II – UEM (2025) » Biblioteca Digital EduSkills.pdf", "text"],

    443: ["HISTORIA/2013/Passei! — Preparação para exames em Moçambique.pdf", "text"],
    388: ["HISTORIA/2016/Passei! — Preparação para exames em Moçambique.pdf", "text"],
    196: ["HISTORIA/2024/História II Resposta.pdf", "text"],
    520: ["HISTORIA/2005/Passei! — Preparação para exames em Moçambique.pdf", "text"],
    497: ["HISTORIA/2008/Passei! — Preparação para exames em Moçambique.pdf", "text"],

    508: ["INGLES_new/2007/Passei! — Preparação para exames em Moçambique.pdf", "text"],
    365: ["INGLES_new/2017/Passei! — Preparação para exames em Moçambique.pdf", "text"],
    302: ["INGLES_new/2020/Passei! — Preparação para exames em Moçambique.pdf", "text"],
    198: ["INGLES_new/2024/Passei! — Preparação para exames em Moçambique.pdf", "text"]
};

const cleanText = (v) => String(v || "").replace(/\s+/g, " ").trim();

const normalize = (v) => String(v || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");

const bigrams = (v) => {
    const out = new Set();
    const t = normalize(v);
    for (let i = 0; i < t.length - 1; i++) out.add(t.slice(i, i + 2));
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

const MARKERS = [
    /Sol\.?\s*:\s*\[?\s*([A-E])\b/gi,
    /Correta\s*:\s*([A-E])\b/gi,
    /Resposta\s*:?\s*["“]?([A-E])["”]?(?![A-Za-zÀ-ÿ])/gi,
    /Resposta\s+([A-E])\b/gi
];

const markersOf = (text) => {
    const found = [];
    for (const regex of MARKERS) {
        for (const m of text.matchAll(regex)) {
            found.push({ pos: m.index, letter: m[1].toUpperCase() });
        }
    }
    return found.sort((a, b) => a.pos - b.pos);
};

const readText = async (file) => {
    const { text } = await PdfExtractionService.readPdf(file);
    return text;
};

const textCache = new Map();

const scoreAt = (text, pos, statement) => {
    let best = 0;
    for (const size of [280, 450, 700, 1000, 1400]) {
        const window = text.slice(Math.max(0, pos - size), pos);
        const score = dice(window, statement);
        if (score > best) best = score;
    }
    return best;
};

// Índice do texto normalizado -> posição no texto original.
// Permite localizar o enunciado na fonte sem depender de
// janelas aproximadas (a base tem enunciados truncados).
const buildIndex = (text) => {
    let norm = "";
    const map = [];

    for (let i = 0; i < text.length; i++) {
        const value = normalize(text[i]);
        if (!value) continue;
        norm += value;
        for (let k = 0; k < value.length; k++) map.push(i);
    }

    return { norm, map };
};

const locateStatement = (index, statement) => {
    const target = normalize(statement);

    for (const size of [60, 45, 34, 26]) {
        if (target.length < Math.max(20, size)) continue;
        const probe = target.slice(0, size);
        const at = index.norm.indexOf(probe);
        if (at < 0) continue;
        if (index.norm.indexOf(probe, at + 1) >= 0) return null;
        return index.map[at];
    }

    return null;
};

const results = [];

for (const [examIdText, source] of Object.entries(SOURCES)) {
    const examId = Number(examIdText);
    const [relative, kind, section] = source;
    const file = path.isAbsolute(relative) ? relative : path.join(ROOT, relative);

    if (!fs.existsSync(file)) {
        results.push({ examId, status: "missing-file", file: relative });
        continue;
    }

    if (!textCache.has(file)) textCache.set(file, await readText(file));
    const fullText = textCache.get(file);

    let text = fullText;
    if (kind === "brochure" || kind === "bio" || kind === "qui") {
        const regex = kind === "bio"
            ? /Resolu[çc][ãa]o\s*de\s*["“”]?Exerc[íi]cios\s*Adaptados["“”]?\s*do\s*Exame\s*de\s*Admiss[ãa]o\s*de\s*Biologia\s*(\d{4})(?:-(I{1,3}))?/gi
            : kind === "qui"
                ? /Exame\s+de\s+Quimica\s+([^\n]{0,14}?)(\d{4})/gi
                : /Resolu[çc][ãa]odoExamedeAdmiss[ãa]ode(20\d{2})(?:[–-](I{1,3}))?/gi;

        const headings = [...fullText.matchAll(regex)]
            .filter((m) => !/\.{4,}/.test(fullText.slice(m.index, m.index + 200)))
            .map((m) => (kind === "qui"
                ? {
                    index: m.index,
                    label: m[2] + (/(I{1,3})/.test(m[1]) ? `-${m[1].match(/(I{1,3})/)[1].toUpperCase()}` : "")
                }
                : {
                    index: m.index,
                    label: m[1] + (m[2] ? `-${m[2].toUpperCase()}` : "")
                }));

        const body = new Map();
        for (const item of headings) body.set(item.label, item.index);
        const ordered = [...body.entries()].sort((a, b) => a[1] - b[1]);
        const at = ordered.findIndex(([label]) => label === section);

        if (at < 0) {
            results.push({ examId, status: "missing-section", section });
            continue;
        }

        const start = ordered[at][1];
        const end = at + 1 < ordered.length ? ordered[at + 1][1] : fullText.length;
        text = fullText.slice(start, end);
    }

    const links = await ExamQuestion.findAll({
        where: { exam_id: examId },
        include: [{
            model: Question,
            as: "question",
            include: [{ model: QuestionOption, as: "options" }]
        }],
        order: [["question_number", "ASC"]]
    });

    const missing = links.filter((l) => !(l.question?.options || []).some((o) => o.is_correct === true));
    if (!missing.length) {
        results.push({ examId, status: "complete" });
        continue;
    }

    const markers = markersOf(text);
    const index = buildIndex(text);
    const usedMarkers = new Set();
    const examResult = { examId, status: "repair", fixed: [], rejected: [] };

    for (const link of missing) {
        const statement = link.question?.statement || "";
        if (normalize(statement).length < 15) {
            examResult.rejected.push({ number: Number(link.question_number), reason: "enunciado curto" });
            continue;
        }

        const options = link.question.options || [];
        const rawPos = locateStatement(index, statement);

        if (rawPos === null) {
            examResult.rejected.push({ number: Number(link.question_number), reason: "enunciado não localizado na fonte" });
            continue;
        }

        // Primeira resposta depois do fim do enunciado.
        const marker = markers.find((m) => m.pos > rawPos && m.pos < rawPos + 8000);

        if (!marker) {
            examResult.rejected.push({ number: Number(link.question_number), reason: "sem resposta após o enunciado" });
            continue;
        }

        if (usedMarkers.has(marker.pos)) {
            examResult.rejected.push({ number: Number(link.question_number), reason: "resposta já usada por outra questão" });
            continue;
        }

        // Entre o enunciado e a resposta têm de estar as
        // alternativas; senão a resposta encontrada é de outra
        // questão.
        const between = text.slice(rawPos, marker.pos);
        const letters = new Set();
        for (const m of between.matchAll(/(?:^|[\s(])([A-E])[.)]/g)) letters.add(m[1]);

        // Nas brochuras as alternativas estão impressas; nas
        // exportações Passei só existe enunciado + resolução.
        if (kind !== "text" && letters.size < 3) {
            examResult.rejected.push({ number: Number(link.question_number), reason: `só ${letters.size} alternativas antes da resposta` });
            continue;
        }

        usedMarkers.add(marker.pos);

        const target = options.find((o) => String(o.option_letter).toUpperCase() === marker.letter);

        if (!target) {
            examResult.rejected.push({ number: Number(link.question_number), reason: `sem opção ${marker.letter}` });
            continue;
        }

        examResult.fixed.push({
            number: Number(link.question_number),
            letter: marker.letter,
            distance: marker.pos - rawPos
        });

        if (APPLY) {
            for (const option of options) {
                const value = option.id === target.id;
                if (option.is_correct !== value) {
                    option.is_correct = value;
                    await option.save();
                }
            }

            const extracted = await ExtractedQuestion.findOne({
                where: { exam_id: examId, question_number: link.question_number },
                include: [{ model: ExtractedQuestionOption, as: "options" }]
            });

            if (extracted && dice(statement, extracted.statement) >= 0.8) {
                for (const option of extracted.options || []) {
                    const value = String(option.option_letter).toUpperCase() === marker.letter;
                    if (option.is_correct !== value) {
                        option.is_correct = value;
                        await option.save();
                    }
                }
            }
        }
    }

    if (examResult.fixed.length) results.push(examResult);
    else results.push({ examId, status: "no-fix", rejected: examResult.rejected });

    console.log(
        `${String(examId).padStart(4)} ${examResult.fixed.length} corrigidas, ` +
        `${examResult.rejected.length} por resolver ` +
        examResult.fixed.map((f) => `Q${f.number}=${f.letter}(+${f.distance})`).join(" ")
    );

    if (VERBOSE) {
        for (const r of examResult.rejected) console.log(`      Q${r.number}: ${r.reason}`);
    }
}

fs.writeFileSync(".scratch/repair-keys.json", JSON.stringify(results, null, 1));
console.log(APPLY ? "\nMODO: apply" : "\nMODO: dry-run (use --apply)");
await sequelize.close();
