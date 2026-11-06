// =====================================================
// GABARITOS DAS BROCHURAS — "Exames Uploads 29-10-2026"
//
// Lê as brochuras de resolução (Física, Matemática,
// Química e Biologia) e aplica as respostas às questões
// UEM já existentes.
//
// Método: cada enunciado da base é localizado dentro da
// secção da brochura; a resposta é o primeiro marcador
// ("Resposta: A", "A resposta certa é D", "Sol.: B")
// que aparece depois desse enunciado e antes do
// enunciado seguinte. Não depende da numeração — as
// brochuras numeram de forma inconsistente e o texto
// vem sem espaços.
//
// Uso:
//   node scripts/apply_brochure_keys_29_10.mjs            (dry-run)
//   node scripts/apply_brochure_keys_29_10.mjs --apply
//   node scripts/apply_brochure_keys_29_10.mjs --book=FIS --verbose
// =====================================

import "dotenv/config";
import fs from "fs";

import {
    sequelize,
    Exam,
    ExamQuestion,
    Question,
    QuestionOption
} from "../src/models/index.js";

import PdfExtractionService
    from "../src/services/pdfExtractionService.js";

const APPLY = process.argv.includes("--apply");
const VERBOSE = process.argv.includes("--verbose");
const ONLY = (process.argv.find((arg) => arg.startsWith("--book=")) || "").split("=")[1] || null;

const DIR = String.raw`D:\Admissao MZ\Exames Uploads 29-10-2026\Respostas`;

const BOOKS = [
    {
        key: "FIS",
        file: "BROCHURA-FISICA-RESOLUCAO-2.pdf",
        subjects: [2, 11, 47],
        heading: /^ResoluçãodoExamedeAdmissãode(20\d{2})(?:[–-]([IV]+))?$/,
        label: (match) => match[1] + (match[2] ? `-${match[2]}` : "")
    },
    {
        key: "MAT",
        file: "MAematica-brochura_exames_2013_2025-4-1-1.pdf",
        subjects: [1, 12, 13, 14, 49],
        heading: /^Exame\s{2,}de\s{2,}Matemática\s*(I{1,4}|IV)?\s{2,}de\s{2,}(20\d{2})([AB])?\s*$/,
        label: (match) => `${match[2]}${match[3] || ""}${match[1] ? `-${match[1]}` : ""}`
    },
    {
        key: "QUI",
        file: "Brochura_QUIMICA_2025.pdf",
        subjects: [34, 9, 10],
        heading: /^Exame de Quimica\s*(I{1,2})?\s*[-–]\s*(20\d{2})\s*$/,
        label: (match) => match[2] + (match[1] ? `-${match[1]}` : "")
    },
    {
        key: "BIO",
        file: "Brochura-de-exames-resolvidos_UEM_Biologia_2013-2025.pdf",
        subjects: [33, 7, 8, 46],
        heading: /^Resoluçãode“ExercíciosAdaptados”doExamedeAdmissãodeBiologia\s*(20\d{2})(?:-([IV]+))?$/,
        label: (match) => match[1] + (match[2] ? `-${match[2]}` : "")
    }
];

const SUPERSCRIPTS = {
    "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4",
    "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9",
    "⁻": "-", "⁺": "+"
};

/**
 * Texto normalizado (sem acentos, espaços nem pontuação)
 * + mapa de cada caractere para a posição original.
 */
const normalizeWithMap = (value) => {
    const source = String(value || "");
    let text = "";
    const map = [];

    for (let i = 0; i < source.length; i++) {
        const char = source[i]
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺]/g, (symbol) => SUPERSCRIPTS[symbol] || "")
            .toLowerCase();

        for (const piece of char) {
            if (/[a-z0-9]/.test(piece)) {
                text += piece;
                map.push(i);
            }
        }
    }

    return { text, map };
};

const normalize = (value) => normalizeWithMap(value).text;

const bigrams = (value) => {
    const text = normalize(value);
    const out = new Set();
    for (let i = 0; i < text.length - 1; i++) out.add(text.slice(i, i + 2));
    return out;
};

const dice = (a, b) => {
    const A = bigrams(a);
    const B = bigrams(b);
    if (!A.size || !B.size) return 0;
    let inter = 0;
    for (const gram of A) if (B.has(gram)) inter++;
    return (2 * inter) / (A.size + B.size);
};

// -----------------------------------------------------
// MARCADORES DE RESPOSTA
// -----------------------------------------------------

const ANSWER_PATTERNS = [
    /Resposta\s*[:：]?\s*[“"]?\s*\(?([A-E])\b/g,
    /resp\s*osta\s*(?:certa|correcta|correta)\s*(?:[ée])?\s*[:.]?\s*(?:a\s*(?:op[çc][ãa]o|alternativa)\s*)?([A-E])\b/g,
    /Sol\.?\s*:?\s*\[?\s*([A-E])\b/g
];

const findAnswers = (text) => {
    const markers = [];

    for (const pattern of ANSWER_PATTERNS) {
        for (const match of text.matchAll(pattern)) {
            markers.push({ index: match.index, letter: match[1].toUpperCase() });
        }
    }

    markers.sort((a, b) => a.index - b.index);

    // remove repetições do mesmo ponto
    const unique = [];
    for (const marker of markers) {
        const previous = unique[unique.length - 1];
        if (previous && Math.abs(previous.index - marker.index) < 3) continue;
        unique.push(marker);
    }

    return unique;
};

// -----------------------------------------------------
// SECÇÕES
// -----------------------------------------------------

const parseBook = async (book) => {
    const file = `${DIR}\\${book.file}`;
    const { text, pages } = await PdfExtractionService.readPdf(file);
    const lines = text.split("\n");

    const headings = [];
    lines.forEach((line, index) => {
        const match = line.trim().match(book.heading);
        if (match) headings.push({ index, label: book.label(match) });
    });

    const body = new Map();
    for (const heading of headings) {
        if (!body.has(heading.label) || body.get(heading.label) < heading.index) {
            body.set(heading.label, heading.index);
        }
    }

    const ordered = [...body.entries()]
        .map(([label, index]) => ({ label, index }))
        .sort((a, b) => a.index - b.index);

    const sections = new Map();

    for (let i = 0; i < ordered.length; i++) {
        const { label, index } = ordered[i];
        const end = i + 1 < ordered.length ? ordered[i + 1].index : lines.length;
        const content = lines.slice(index + 1, end).join("\n");

        sections.set(label, {
            text: content,
            normalized: normalizeWithMap(content),
            answers: findAnswers(content)
        });
    }

    return { file, pages, sections };
};

// -----------------------------------------------------
// CANDIDATOS NA BD
// -----------------------------------------------------

const exams = await Exam.findAll({
    where: { university_id: 1, exam_type: "admission" },
    order: [["id", "ASC"]]
});

const examQuestions = new Map();

const loadExam = async (examId) => {
    if (examQuestions.has(examId)) return examQuestions.get(examId);

    const links = await ExamQuestion.findAll({
        where: { exam_id: examId },
        include: [{
            model: Question,
            as: "question",
            include: [{ model: QuestionOption, as: "options" }]
        }],
        order: [["question_number", "ASC"]]
    });

    const rows = links.map((link) => ({
        number: Number(link.question_number),
        questionId: link.question?.id,
        statement: link.question?.statement || "",
        options: link.question?.options || []
    }));

    examQuestions.set(examId, rows);
    return rows;
};

// -----------------------------------------------------
// APLICAÇÃO
// -----------------------------------------------------

const summary = [];

for (const book of BOOKS) {
    if (ONLY && ONLY !== book.key) continue;

    const { sections } = await parseBook(book);
    console.log(`\n########## ${book.key} — ${sections.size} secções`);

    const candidates = exams.filter((exam) => book.subjects.includes(Number(exam.subject_id)));

    for (const [label, section] of sections) {
        const year = Number((label.match(/20\d{2}/) || [])[0]);
        const roman = (label.match(/-([IV]+)$/) || [])[1] || null;

        if (!year) continue;

        const byYear = candidates.filter((exam) => Number(exam.year) === year);

        let best = null;
        let second = null;

        for (const exam of byYear) {
            const rows = await loadExam(exam.id);
            if (rows.length < 10) continue;

            const located = [];

            for (const row of rows) {
                const statement = normalize(row.statement);
                if (statement.length < 25) continue;

                // tenta o início do enunciado e, se o OCR da
                // brochura estiver furado, um troço mais à frente
                let found = null;
                for (const offset of [0, 20, 40, 60, 80]) {
                    if (offset + 25 > statement.length) break;
                    const chunk = statement.slice(offset, offset + 25);
                    const index = section.normalized.text.indexOf(chunk);
                    if (index < 0) continue;
                    found = { index, offset };
                    break;
                }

                if (!found) continue;

                const start = Math.max(0, found.index - found.offset);
                located.push({
                    row,
                    position: section.normalized.map[start]
                });
            }

            const ratio = located.length / rows.length;
            const score = ratio + (roman && exam.title.includes(` ${roman} `) ? 0.1 : 0);

            const candidate = { exam, rows, located, ratio, score };

            if (!best || score > best.score) {
                second = best;
                best = candidate;
            } else if (!second || score > second.score) {
                second = candidate;
            }
        }

        if (!best || best.ratio < 0.5) {
            console.log(`  ${label}: sem exame correspondente (${best ? (best.ratio * 100).toFixed(0) : 0}%)`);
            summary.push({ book: book.key, label, status: "sem-exame", exam: best?.exam?.id || null });
            continue;
        }

        const located = best.located.sort((a, b) => a.position - b.position);
        const markers = section.answers;

        // ---- âncoras: enunciado localizado + resposta seguinte ----
        const anchors = [];
        let ambiguous = 0;
        let noMarker = 0;

        for (let i = 0; i < located.length; i++) {
            const from = located[i].position;
            const to = located[i + 1]?.position ?? section.text.length;
            const inside = markers.filter(
                (marker) => marker.index > from && marker.index < to
            );

            if (!inside.length) { noMarker++; continue; }
            if (inside.length > 1) ambiguous++;

            anchors.push({
                number: located[i].row.number,
                marker: inside[0]
            });
        }

        const seen = new Set();
        const clean = anchors.filter((anchor) => {
            if (seen.has(anchor.number)) return false;
            seen.add(anchor.number);
            return true;
        });

        const assignments = new Map(
            clean.map((anchor) => [anchor.number, {
                letter: anchor.marker.letter,
                marker: anchor.marker,
                filled: false
            }])
        );

        const numbers = best.rows.map((row) => row.number).sort((a, b) => a - b);

        const fill = (questions, between) => {
            if (!questions.length || questions.length !== between.length) return;
            questions.forEach((number, index) => {
                if (assignments.has(number)) return;
                assignments.set(number, {
                    letter: between[index].letter,
                    marker: between[index],
                    filled: true
                });
            });
        };

        for (let i = 0; i < clean.length; i++) {
            const current = clean[i];
            const next = clean[i + 1];
            const between = markers.filter(
                (marker) => marker.index > current.marker.index
                    && (!next || marker.index < next.marker.index)
            );
            const questions = numbers.filter(
                (number) => number > current.number && (!next || number < next.number)
            );
            fill(questions, between);
        }

        if (clean.length) {
            fill(
                numbers.filter((number) => number < clean[0].number),
                markers.filter((marker) => marker.index < clean[0].marker.index)
            );
        }

        // ---- 2ª passagem: questões cujo enunciado o OCR
        // não permitiu localizar. Compara o enunciado da BD
        // com o texto imediatamente antes de cada resposta.
        const regions = markers.map((marker, index) => ({
            marker,
            text: section.text.slice(
                index ? markers[index - 1].index : 0,
                marker.index
            ).slice(0, 600)
        }));

        for (const row of best.rows) {
            if (assignments.has(row.number)) continue;
            const statement = row.statement;
            if (!statement || statement.trim().length < 30) continue;

            let top = null;
            let runnerUp = null;

            for (const region of regions) {
                const score = dice(statement, region.text);
                if (!top || score > top.score) {
                    runnerUp = top;
                    top = { region, score };
                } else if (!runnerUp || score > runnerUp.score) {
                    runnerUp = { region, score };
                }
            }

            if (
                top && top.score >= 0.6
                && (!runnerUp || top.score - runnerUp.score >= 0.05)
            ) {
                assignments.set(row.number, {
                    letter: top.region.marker.letter,
                    marker: top.region.marker,
                    filled: true
                });
            }
        }

        // ---- 3ª passagem: questões sem enunciado na BD.
        // O texto do enunciado é reconstruído a partir da
        // brochura (número da questão até às alternativas).
        let statementsFixed = 0;

        for (const row of best.rows) {
            if (String(row.statement || "").trim()) continue;

            const assignment = assignments.get(row.number);
            if (!assignment?.marker) continue;

            const markerIndex = assignment.marker.index;
            const pattern = new RegExp(`(?:^|\\n)\\s*${row.number}\\.\\s+`, "g");

            let start = -1;
            for (const match of section.text.slice(0, markerIndex).matchAll(pattern)) {
                start = match.index;
            }
            if (start < 0) continue;

            const tail = section.text.slice(start, markerIndex);
            const option = tail.match(/\sA\s*[.:)]\s*/);
            const end = option ? start + option.index : markerIndex;

            const raw = section.text
                .slice(start, end)
                .replace(new RegExp(`^\\s*${row.number}\\.\\s*`), "")
                .replace(/\s+/g, " ")
                .trim();

            const letters = (raw.match(/[A-Za-zÀ-ÿ]/g) || []).length;
            if (raw.length < 20 || letters < 15) continue;
            if (letters / raw.length < 0.5) continue;

            if (APPLY) {
                await Question.update(
                    { statement: raw.slice(0, 2000) },
                    { where: { id: row.questionId } }
                );
            }

            row.statement = raw;
            statementsFixed++;
        }

        // ---- aplicar ----
        let assigned = 0;
        let changed = 0;
        let already = 0;
        let conflicts = 0;

        for (const [number, assignment] of assignments) {
            const row = best.rows.find((item) => item.number === number);
            if (!row) { conflicts++; continue; }

            const target = row.options.find(
                (option) => String(option.option_letter).toUpperCase() === assignment.letter
            );
            if (!target) { conflicts++; continue; }

            assigned++;

            const currentCorrect = row.options.filter(
                (option) => option.is_correct === true
            );

            if (currentCorrect.length === 1 && currentCorrect[0].id === target.id) {
                already++;
                continue;
            }

            if (APPLY) {
                for (const option of row.options) {
                    const value = option.id === target.id;
                    if (option.is_correct !== value) {
                        await option.update({ is_correct: value });
                    }
                }
            }

            changed++;
        }

        console.log(
            `  ${label.padEnd(10)} -> #${String(best.exam.id).padEnd(4)} ` +
            `${String(best.exam.title).slice(0, 44).padEnd(44)} ` +
            `enunciados=${String(located.length).padStart(2)}/${String(best.rows.length).padStart(2)} ` +
            `respostas=${String(assigned).padStart(2)} (${[...assignments.values()].filter((item) => item.filled).length} por ordem) ` +
            `aplicar=${String(changed).padStart(2)} ` +
            `já=${String(already).padStart(2)} dup=${ambiguous} sem-marcador=${noMarker}` +
            (statementsFixed ? ` enunciados+${statementsFixed}` : "") +
            (second ? ` 2º=#${second.exam.id} ${(second.ratio * 100).toFixed(0)}%` : "")
        );

        if (VERBOSE && ambiguous) {
            for (let i = 0; i < located.length; i++) {
                const to = located[i + 1]?.position ?? section.text.length;
                const inside = markers.filter((m) => m.index > located[i].position && m.index < to);
                if (inside.length > 1) {
                    console.log(
                        `     Q${located[i].row.number}: ${inside.length} marcadores ` +
                        `(${inside.map((m) => m.letter).join(",")})`
                    );
                }
            }
        }

        summary.push({
            book: book.key,
            label,
            exam: best.exam.id,
            title: best.exam.title,
            located: located.length,
            questions: best.rows.length,
            answers: markers.length,
            assigned,
            changed,
            already,
            ambiguous,
            noMarker,
            conflicts,
            status: "ok"
        });
    }
}

fs.writeFileSync(
    APPLY ? ".scratch/brochure-keys-applied.json" : ".scratch/brochure-keys-dry.json",
    JSON.stringify(summary, null, 1)
);

const ok = summary.filter((item) => item.status === "ok");
console.log(`\nsecções ligadas: ${ok.length}/${summary.length}`);
console.log(`respostas a aplicar: ${ok.reduce((sum, item) => sum + item.changed, 0)}`);
console.log(APPLY ? "MODO: apply" : "MODO: dry-run (use --apply)");

await sequelize.close();
