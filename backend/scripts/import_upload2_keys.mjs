// =====================================================
// GABARITOS — pasta "UPLOAD_2. 23.10.2026"
//
// Mesma lógica de verificação da sessão anterior:
//
//  1) "locate": cada enunciado da BD é localizado no PDF
//     (texto normalizado, ocorrência única) e lê-se a
//     primeira resposta que vem a seguir.
//  2) "numbered": guias que são só uma lista "1. C. texto";
//     a letra é confirmada pelo texto da alternativa na BD.
//
// Nada é aplicado sem confirmação; no fim os exames com
// gabarito completo são publicados (script separado).
//
// Uso:
//   node scripts/import_upload2_keys.mjs            (dry-run)
//   node scripts/import_upload2_keys.mjs --apply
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

const ROOT = String.raw`D:\Admissao MZ\Exames\UPLOAD_2. 23.10.2026`;
const APPLY = process.argv.includes("--apply");
const VERBOSE = process.argv.includes("--verbose");
const ONLY = Number((process.argv.find((a) => a.startsWith("--only=")) || "").split("=")[1]) || 0;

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
    /\[CORRECTA\]\s*([A-E])\s*[.)]/gi,
    /Correta\s*:\s*([A-E])\b/gi,
    /Resposta\s*:\s*["“]?([A-E])["”]?(?![A-Za-zÀ-ÿ])/gi,
    /Resposta\s+([A-E])\b/gi,
    /Sol\.?\s*:\s*\[?\s*([A-E])\b/gi
];

const markersOf = (text) => {
    const found = [];
    MARKERS.forEach((regex, kind) => {
        for (const m of text.matchAll(regex)) {
            found.push({ pos: m.index, letter: m[1].toUpperCase(), kind });
        }
    });
    return found.sort((a, b) => a.pos - b.pos);
};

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

        // Se o excerto aparece mais de uma vez, alarga-se até ser
        // único (até ao fim do enunciado).
        for (let length = size; length <= Math.min(target.length, 140); length += 8) {
            const probe = target.slice(0, length);
            const at = index.norm.indexOf(probe);
            if (at < 0) break;
            if (index.norm.indexOf(probe, at + 1) >= 0) continue;
            return index.map[at];
        }
    }

    return null;
};

// Nas chaves numeradas a alternativa vem seguida de comentário
// ("E. Prosa: o texto é em prosa..."); compara-se também só a
// parte antes dos dois pontos.
const textMatch = (source, option) => {
    const full = dice(source, option);
    const head = cleanText(String(source || "").split(/[:;]/)[0]);
    const partial = normalize(head).length >= 10 ? dice(head, option) : 0;
    return Math.max(full, partial);
};

const countOptionLetters = (text, from, to) => {
    const letters = new Set();
    for (const m of text.slice(from, to).matchAll(/(?:^|[\s(])([A-E])[.)]/g)) letters.add(m[1]);
    return letters.size;
};

// -----------------------------------------------------
// fontes
// -----------------------------------------------------

const U2 = (rel) => path.join(ROOT, rel);

const SOURCES = [
    // ---------------- UEM · Português ----------------
    { file: "Portugues/2005/Passei! — Preparação para exames em Moçambique.pdf", mode: "locate", exams: [523] },
    { file: "Portugues/2009/Passei! — Preparação para exames em Moçambique.pdf", mode: "locate", exams: [490] },
    { file: "Portugues/2017/Passei! — Preparação para exames em Moçambique.pdf", mode: "locate", exams: [369, 383] },

    { file: "Portugues/2022/UEM_2022_Guia_Portugues_I.pdf", mode: "numbered", exams: [271] },
    { file: "Portugues/2022/UEM_2022_Guia_Portugues_II.pdf", mode: "numbered", exams: [272] },
    { file: "Portugues/2022/UEM_2022_Guia_Portugues_III.pdf", mode: "numbered", exams: [249] },
    { file: "Portugues/2022/UEM_2022_Guia_Portugues_IV.pdf", mode: "numbered", exams: [251] },

    { file: "Portugues/2024/Guia Pt I 2024.pdf", mode: "locate", exams: [215] },
    { file: "Portugues/2024/Guia Pt II 2024.pdf", mode: "locate", exams: [213] },
    { file: "Portugues/2024/Guia Pt III 2024.pdf", mode: "locate", exams: [197] },

    { file: "Portugues/2025/Guia Pt I 2025.pdf", mode: "locate", exams: [189] },
    { file: "Portugues/2025/Guia Pt II 2025.pdf", mode: "locate", exams: [172] },
    { file: "Portugues/2025/Guia Pt III 2025.pdf", mode: "locate", exams: [173] },


    { file: "Portugues/REsposta/Português - ACIPOL 2021t.pdf", mode: "locate", exams: [288] },

    // ---------------- ACIPOL · História ----------------
    { file: "Historia/Respostas/História - ACIPOL 2012.pdf", mode: "locate", exams: [458] },
    { file: "Historia/Respostas/História - ACIPOL 2013.pdf", mode: "locate", exams: [449] },
    { file: "Historia/Respostas/História - ACIPOL 2016.pdf", mode: "locate", exams: [400] },
    { file: "Historia/Respostas/História - ACIPOL 2022.pdf", mode: "locate", exams: [261] },
    { file: "Historia/Respostas/História - ACIPOL 2025.pdf", mode: "locate", exams: [177] },
    { file: "Historia/Respostas/História 2023pdf.pdf", mode: "locate", exams: [235] },
    { file: "Historia/Respostas/Passei! — 2021Preparação para exames em Moçambique.pdf", mode: "locate", exams: [293] },
    { file: "Historia/Respostas/História - ACIPOL 2010t.pdf", mode: "locate", exams: [478] },
    { file: "Historia/Respostas/Historia Acipol 2011.pdf", mode: "locate", exams: [467] },
    { file: "Historia/Respostas/História - ACIPOL 2019.pdf", mode: "locate", exams: [334] },

    // ---------------- UEM · Química ----------------
    { file: "QUIMICA/2005/Passei! — Preparação para exames em Moçambique.pdf", mode: "locate", exams: [525] },
    { file: "QUIMICA/2006/Passei! — Preparação para exames em Moçambique.pdf", mode: "locate", exams: [516] },
    { file: "QUIMICA/2007/Passei! — Preparação para exames em Moçambique.pdf", mode: "locate", exams: [509] },
    { file: "QUIMICA/2008/Passei! — Preparação para exames em Moçambique.pdf", mode: "locate", exams: [499] },
    { file: "QUIMICA/2009/Passei! — Preparação para exames em Moçambique.pdf", mode: "locate", exams: [492] },
    { file: "QUIMICA/2011/Passei! — Preparação para exames em Moçambique.pdf", mode: "locate", exams: [468] },
    { file: "QUIMICA/2012/Passei! — Preparação para exames em Moçambique.pdf", mode: "locate", exams: [459] },

    // ---------------- Teatro ----------------
    { file: "Teatro/2026/passei-teatro-2026-resolucao.pdf", mode: "locate", exams: [551] }
];

// -----------------------------------------------------
// helpers
// -----------------------------------------------------

const textCache = new Map();

const readText = async (file) => {
    if (!textCache.has(file)) textCache.set(file, await PdfExtractionService.readPdf(file));
    return textCache.get(file);
};

const examQuestions = async (examId) => ExamQuestion.findAll({
    where: { exam_id: examId },
    include: [{
        model: Question,
        as: "question",
        include: [{ model: QuestionOption, as: "options" }]
    }],
    order: [["question_number", "ASC"]]
});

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

// -----------------------------------------------------
// execução
// -----------------------------------------------------

const summary = [];

for (const source of SOURCES) {
    const file = U2(source.file);

    if (!fs.existsSync(file)) {
        summary.push({ ...source, status: "missing-file" });
        console.log(`FALTA FICHEIRO  ${source.file}`);
        continue;
    }

    const { text } = await readText(file);
    const markers = markersOf(text);
    const index = buildIndex(text);

    // ---- avaliar cada candidato ----
    const evaluations = [];

    for (const examId of source.exams) {
        if (ONLY && ONLY !== examId) continue;

        const exam = await Exam.findByPk(examId);
        if (!exam) continue;

        const links = await examQuestions(examId);
        if (!links.length) {
            evaluations.push({ examId, exam, links, mapping: new Map(), agreement: 0, note: "sem questões" });
            continue;
        }

        const mapping = new Map(); // nº questão -> letra
        let located = 0;
        let withOptions = 0;
        let optionTextsOk = 0;
        let parsedCount = 0;

        if (source.mode === "numbered") {
            const entries = [...text.matchAll(/^\s*(\d{1,3})\.\s*([A-E])\s*[.)\-–]?\s*(.*)$/gm)]
                .map((m) => ({ number: Number(m[1]), letter: m[2].toUpperCase(), text: cleanText(m[3]) }));

            parsedCount = entries.length;

            // A numeração do guia pode estar deslocada em relação à
            // base; testa-se um pequeno conjunto de deslocamentos e
            // escolhe-se o que tem mais alternativas a coincidir.
            let bestOffset = 0;
            let bestScore = -1;
            let bestAgree = 0;
            const variants = [];

            for (const offset of [0, 1, -1, 2, -2]) {
                let hits = 0;
                let compared = 0;

                for (const entry of entries) {
                    const number = entry.number + offset;
                    const link = links.find((l) => Number(l.question_number) === number);
                    if (!link) continue;
                    const option = (link.question.options || []).find(
                        (o) => String(o.option_letter).toUpperCase() === entry.letter
                    );
                    if (!option) continue;
                    compared++;
                    if (entry.text && normalize(entry.text).length >= 8
                        && textMatch(entry.text, option.option_text) >= 0.6) hits++;
                }

                const agree = compared ? hits / compared : 0;
                variants.push({ offset, compared, hits, agree });

                if (compared >= 5 && agree > bestScore) {
                    bestScore = agree;
                    bestOffset = offset;
                    bestAgree = agree;
                }
            }

            // Alinhamento por questão: procura-se a questão da BD cuja
            // alternativa (da mesma letra) tem o texto mais parecido.
            // Isto corrige deslizes locais de numeração no guia.
            const assigned = new Map(); // nº BD -> {letter, score}

            for (const entry of entries) {
                const same = entry.number + bestOffset;
                let chosenNumber = null;
                let chosenScore = 0;

                if (entry.text && normalize(entry.text).length >= 8) {
                    const scored = links.map((l) => {
                        const option = (l.question.options || []).find(
                            (o) => String(o.option_letter).toUpperCase() === entry.letter
                        );
                        return {
                            number: Number(l.question_number),
                            score: option ? textMatch(entry.text, option.option_text) : 0
                        };
                    }).sort((a, b) => b.score - a.score);

                    const first = scored[0];
                    const second = scored[1];

                    if (first && first.score >= 0.62
                        && (!second || first.score - second.score >= 0.05)) {
                        chosenNumber = first.number;
                        chosenScore = first.score;
                    }
                }

                if (chosenNumber === null) {
                    const link = links.find((l) => Number(l.question_number) === same);
                    if (!link) continue;
                    const option = (link.question.options || []).find(
                        (o) => String(o.option_letter).toUpperCase() === entry.letter
                    );
                    if (!option) continue;
                    chosenNumber = same;
                    chosenScore = entry.text ? textMatch(entry.text, option.option_text) : 0;
                }

                const previous = assigned.get(chosenNumber);
                if (previous && previous.score >= chosenScore) continue;
                assigned.set(chosenNumber, { letter: entry.letter, score: chosenScore });
            }

            for (const [number, item] of assigned) {
                mapping.set(number, item.letter);
                if (item.score >= 0.6) optionTextsOk++;
            }

            optionTextsOk = Math.round(bestAgree * mapping.size);
            if (bestOffset !== 0) console.log(`     deslocamento aplicado: ${bestOffset}`);
        } else {
            const usedMarkers = new Set();

            for (const link of links) {
                const statement = link.question?.statement || "";
                if (normalize(statement).length < 20) continue;

                const rawPos = locateStatement(index, statement);
                if (rawPos === null) continue;

                const marker = markers.find((m) => m.pos > rawPos && m.pos < rawPos + 8000);
                if (!marker || usedMarkers.has(marker.pos)) continue;

                const letters = countOptionLetters(text, rawPos, marker.pos);
                // O marcador [CORRECTA] identifica a alternativa
                // directamente; os outros formatos exigem as opções
                // impressas antes da resposta.
                if (marker.kind !== 0 && letters > 0 && letters < 3) continue;

                const options = link.question.options || [];
                const target = options.find((o) => String(o.option_letter).toUpperCase() === marker.letter);
                if (!target) continue;

                usedMarkers.add(marker.pos);
                located++;
                if (letters >= 3) withOptions++;
                mapping.set(Number(link.question_number), marker.letter);
            }
        }

        const total = links.length;
        const ratio = total ? mapping.size / total : 0;
        const agreement = source.mode === "numbered"
            ? (mapping.size ? optionTextsOk / mapping.size : 0)
            : 0;

        evaluations.push({
            examId,
            exam,
            links,
            mapping,
            ratio,
            agreement,
            located,
            withOptions,
            parsedCount
        });
    }

    if (!evaluations.length) continue;

    // melhor candidato: maior cobertura; no modo numbered exige
    // confirmação pelo texto das alternativas.
    const ranked = evaluations
        .filter((e) => e.links.length)
        .sort((a, b) => b.ratio - a.ratio);

    const chosen = ranked[0];

    if (!chosen) {
        console.log(`SEM CANDIDATO  ${source.file}`);
        continue;
    }

    const ok = source.mode === "numbered"
        ? chosen.ratio >= 0.6 && chosen.agreement >= 0.6
        : chosen.ratio >= 0.5;

    console.log(
        `${String(chosen.examId).padStart(4)} ${source.mode.padEnd(8)} ` +
        `${String(chosen.exam.title).slice(0, 46).padEnd(46)} ` +
        `ligadas=${String(chosen.mapping.size).padStart(3)}/${String(chosen.links.length).padStart(3)} ` +
        `(${(chosen.ratio * 100).toFixed(0)}%)` +
        (source.mode === "numbered" ? ` texto=${(chosen.agreement * 100).toFixed(0)}%` : ` comOpts=${chosen.withOptions}`) +
        ` ${ok ? "OK" : "REJEITADO"}`
    );

    for (const other of ranked.slice(1)) {
        console.log(`     (alternativa ${other.examId}: ${(other.ratio * 100).toFixed(0)}%)`);
    }

    if (VERBOSE && !ok) {
        console.log(`     notas: parsed=${chosen.parsedCount}`);
    }

    summary.push({
        file: source.file,
        mode: source.mode,
        examId: chosen.examId,
        title: chosen.exam.title,
        linked: chosen.mapping.size,
        total: chosen.links.length,
        ratio: chosen.ratio,
        agreement: chosen.agreement,
        ok
    });

    if (!APPLY || !ok) continue;

    // ---- aplicar ----
    let changed = 0;

    for (const [number, letter] of chosen.mapping) {
        const link = chosen.links.find((l) => Number(l.question_number) === number);
        if (!link) continue;

        const options = link.question.options || [];
        const target = options.find((o) => String(o.option_letter).toUpperCase() === letter);
        if (!target) continue;

        changed += await setCorrect(options, target);

        const extracted = await ExtractedQuestion.findOne({
            where: { exam_id: chosen.examId, question_number: number },
            include: [{ model: ExtractedQuestionOption, as: "options" }]
        });

        if (extracted && dice(link.question.statement, extracted.statement) >= 0.8) {
            const extTarget = (extracted.options || []).find(
                (o) => String(o.option_letter).toUpperCase() === letter
            );
            if (extTarget) await setCorrect(extracted.options || [], extTarget);
        }
    }

    // documento do gabarito
    const original = path.basename(file);
    const parsedAnswers = Object.fromEntries([...chosen.mapping].map(([n, l]) => [n, l]));
    const document = await ExamDocument.findOne({
        where: { exam_id: chosen.examId, document_type: "answer_key", original_name: original }
    });

    if (document) {
        await document.update({ parsed_answers: JSON.stringify(parsedAnswers), status: "processed" });
    } else {
        await ExamDocument.create({
            exam_id: chosen.examId,
            file_name: original,
            original_name: original,
            file_path: path.relative(process.cwd(), file).split(path.sep).join("/"),
            file_type: "application/pdf",
            file_size: fs.statSync(file).size,
            pages: null,
            document_type: "answer_key",
            parsed_answers: JSON.stringify(parsedAnswers),
            status: "processed"
        });
    }

    console.log(`      APLICADO: ${chosen.mapping.size} respostas (${changed} opções alteradas)`);
}

fs.writeFileSync(".scratch/upload2-keys.json", JSON.stringify(summary, null, 1));

const accepted = summary.filter((s) => s.ok);
console.log(`\nfontes=${summary.length} aceites=${accepted.length} rejeitadas=${summary.filter((s) => s.ok === false).length}`);
console.log(APPLY ? "MODO: apply" : "MODO: dry-run (use --apply)");

await sequelize.close();
