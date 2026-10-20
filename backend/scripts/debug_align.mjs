// Depuração do alinhamento: para uma amostra de questões,
// mostra onde o enunciado foi encontrado na brochura e o
// cabeçalho de questão mais próximo (com texto).
import "dotenv/config";
import path from "path";
import { sequelize, ExtractedQuestion }
    from "../src/models/index.js";
import { default as Pdf }
    from "../src/services/pdfExtractionService.js";

const DIR = String.raw`D:\Admissao MZ\Exames\Respostas`;

const [file, start, examId, label, sampleStr] =
    process.argv.slice(2);

const SAMPLE = sampleStr
    ? sampleStr.split(",").map(Number)
    : null;

const SECTIONS_ALL = [
    ["Brochura_QUIMICA_2025.pdf", 6521, 16],
    ["Brochura_QUIMICA_2025.pdf", 8576, null],
    ["BROCHURA-FISICA-RESOLUCAO-2.pdf", 8095, 17],
    ["BROCHURA-FISICA-RESOLUCAO-2.pdf", 9766, null],
    ["MAematica-brochura_exames_2013_2025-4-1-1.pdf", 10027, 18],
    ["MAematica-brochura_exames_2013_2025-4-1-1.pdf", 12414, 19],
    ["MAematica-brochura_exames_2013_2025-4-1-1.pdf", 14814, 20],
    ["MAematica-brochura_exames_2013_2025-4-1-1.pdf", 17697, null],
];

const HEADER = /^(\d{1,3})[.)]?\s*(?=[A-Za-zÀ-ÿ"“(])/;

const norm = (s) =>
    s.toLowerCase()
        .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]/g, "");

const { text } = await Pdf.readPdf(path.join(DIR, file));
const lines = text.split("\n").map(l => l.trim()).filter(Boolean);

const nextStart = SECTIONS_ALL
    .filter(([f, s]) => f === file && s > start)
    .map(([, s]) => s)
    .sort((a, b) => a - b)[0] ?? lines.length;

const marks = [];
for (let i = start; i < nextStart; i++) {
    const l = lines[i];
    if (l.length < 25) continue;
    const m = l.match(HEADER);
    if (m) {
        const n = parseInt(m[1], 10);
        if (n >= 1 && n <= 60) marks.push({ n, i });
    }
}

const questions = await ExtractedQuestion.findAll({
    where: { exam_id: examId },
    order: [["question_number", "ASC"]],
    limit: SAMPLE ? 500 : 6
});

for (const q of questions) {
    if (SAMPLE && !SAMPLE.includes(q.question_number)) continue;

    const probe = norm(q.statement).slice(0, 80);
    let hit = null;

    if (probe.length >= 30) {
        for (let i = start; i < nextStart; i++) {
            const window = norm(
                lines.slice(i, i + 3).join("")
            ).slice(0, 160);
            if (window.length >= probe.length &&
                window.includes(probe)) {
                hit = i;
                break;
            }
        }
    }

    console.log(`\n--- exame ${q.question_number}: ` +
        `"${q.statement.slice(0, 70).replace(/\n/g, " ")}"`);

    if (hit === null) {
        console.log("    NÃO LOCALIZADA na brochura");
        continue;
    }

    let best = null;
    for (const m of marks) {
        if (m.i <= hit) best = m;
        else break;
    }

    console.log(`    brochura linha ${hit}` +
        (best
            ? ` | cabeçalho ${best.n} (linha ${best.i}): ` +
              `"${lines[best.i].slice(0, 60)}"`
            : " | sem cabeçalho anterior"));
    console.log(`    contexto: "${lines[hit].slice(0, 70)}"`);
}

await sequelize.close();
