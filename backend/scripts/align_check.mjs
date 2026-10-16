// =====================================================
// VERIFICAÇÃO DE ALINHAMENTO (v2)
//
// Para cada questão extraída, localiza o enunciado na
// secção da brochura e caminha até ao cabeçalho de
// questão mais próximo. Reporta a distribuição de
// (nº brochura - nº exame). Se não for 0 em todos,
// as respostas ficariam aplicadas às questões erradas.
// =====================================================

import "dotenv/config";
import path from "path";
import { sequelize, ExtractedQuestion }
    from "../src/models/index.js";
import { default as Pdf }
    from "../src/services/pdfExtractionService.js";

const DIR = String.raw`D:\Admissao MZ\Exames\Respostas`;

// [ficheiro, início da secção, exam_id, rótulo]
const SECTIONS = [
    ["Brochura_QUIMICA_2025.pdf", 6521, 16, "Química 2019"],
    ["Brochura_QUIMICA_2025.pdf", 8576, null, "corte: Química 2020"],

    ["BROCHURA-FISICA-RESOLUCAO-2.pdf", 8095, 17, "Física 2019"],
    ["BROCHURA-FISICA-RESOLUCAO-2.pdf", 9766, null, "corte: Física 2020"],

    ["MAematica-brochura_exames_2013_2025-4-1-1.pdf", 10027, 18, "Matemática 2019"],
    ["MAematica-brochura_exames_2013_2025-4-1-1.pdf", 12414, 19, "Mat. I 2020"],
    ["MAematica-brochura_exames_2013_2025-4-1-1.pdf", 14814, 20, "Mat. II 2020"],
    ["MAematica-brochura_exames_2013_2025-4-1-1.pdf", 17697, null, "corte: Mat. I 2021"],
];

// Cabeçalho de questão na brochura: número + pontuação
// seguido de texto razoavelmente longo (linhas curtas
// são artefactos de resolução).
const HEADER = /^(\d{1,3})[.)]?\s*(?=[A-Za-zÀ-ÿ"“(])/;

const norm = (s) =>
    s.toLowerCase()
        .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]/g, "");

const cache = new Map();
const getLines = async (file) => {
    if (!cache.has(file)) {
        const { text } = await Pdf.readPdf(path.join(DIR, file));
        cache.set(file,
            text.split("\n").map(l => l.trim()).filter(Boolean));
    }
    return cache.get(file);
};

// Índices dos cabeçalhos de questão de uma secção
const headerIndex = (lines, start, end) => {
    const marks = [];
    for (let i = start; i < end; i++) {
        const l = lines[i];
        if (l.length < 25) continue;
        const m = l.match(HEADER);
        if (m) {
            const n = parseInt(m[1], 10);
            if (n >= 1 && n <= 60) marks.push({ n, i });
        }
    }
    return marks;
};

// Localiza a posição do enunciado na fatia `slice`
// (offset = índice absoluto do início da fatia) e
// devolve o nº da questão da brochura correspondente.
const locate = (slice, offset, marks, statement) => {
    const probe = norm(statement).slice(0, 80);
    if (probe.length < 30) return { found: false };

    for (let i = 0; i < slice.length; i++) {
        const window = norm(
            slice.slice(i, i + 3).join("")
        ).slice(0, 160);
        if (window.length >= probe.length &&
            window.includes(probe)) {
            const abs = offset + i;
            let best = null;
            for (const m of marks) {
                if (m.i <= abs) best = m;
                else break;
            }
            return {
                found: true,
                line: abs,
                brocha: best ? best.n : null
            };
        }
    }
    return { found: false };
};

// =====================================
// MAIN
// =====================================

for (const [file, start, examId, label] of SECTIONS) {

    if (examId === null) continue;

    const lines = await getLines(file);

    const nextStart = SECTIONS
        .filter(([f, s]) => f === file && s > start)
        .map(([, s]) => s)
        .sort((a, b) => a - b)[0] ?? lines.length;

    const secLines = lines.slice(start, nextStart);
    const marks = headerIndex(lines, start, nextStart);

    const questions = await ExtractedQuestion.findAll({
        where: { exam_id: examId },
        order: [["question_number", "ASC"]]
    });

    const dist = {};
    const misses = [];

    for (const q of questions) {
        const r = locate(secLines, start, marks, q.statement);
        if (!r.found || r.brocha === null) {
            misses.push(q.question_number);
            continue;
        }
        const delta = r.brocha - q.question_number;
        dist[delta] = (dist[delta] ?? 0) + 1;
    }

    const summary = Object.entries(dist)
        .map(([k, v]) => `Δ${k}:${v}`)
        .join(" ");

    console.log(
        `\n=== ${label} (exam ${examId}): ` +
        `${questions.length} questões | dist ${summary || "?"}` +
        (misses.length ? ` | não localizadas: [${misses.join(",")}]` : "")
    );
}

await sequelize.close();
