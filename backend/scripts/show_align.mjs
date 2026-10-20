// Mostra o mapa de alinhamento exame->brochura que o
// apply_brochure_answers calcula, para inspecção.
// Uso: node scripts/show_align.mjs <exam_id> <ficheiro> <start> <end>
import "dotenv/config";
import path from "path";
import { sequelize, ExtractedQuestion }
    from "../src/models/index.js";
import { default as Pdf }
    from "../src/services/pdfExtractionService.js";

const [examIdStr, file, startStr, endStr] =
    process.argv.slice(2);

const normText = (s) =>
    s.toLowerCase()
        .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]/g, "");

const prefixScore = (headerText, statement) => {
    const probe = normText(statement).slice(0, 100);
    if (probe.length < 12 || headerText.length < 12) return 0;
    const len = Math.min(probe.length, headerText.length);
    let k = 0;
    while (k < len && probe[k] === headerText[k]) k++;
    return k;
};

const DIR = String.raw`D:\Admissao MZ\Exames\Respostas`;
const { text } = await Pdf.readPdf(path.join(DIR, file));
const lines = text.split("\n").map(l => l.trim()).filter(Boolean);

const start = parseInt(startStr, 10);
const end = parseInt(endStr, 10);

const headers = {};
const solo = /^(\d{1,3})[.)]$/;
const withText = /^(\d{1,3})[.)]\s*(\S.*)$/;

for (let i = start; i < end; i++) {
    const line = lines[i] ?? "";
    let n = null;
    let from = i + 1;
    const m2 = line.match(withText);
    const m1 = line.match(solo);
    if (m2) { n = parseInt(m2[1], 10); from = i; }
    else if (m1) { n = parseInt(m1[1], 10); }
    if (n === null || n < 1 || n > 70) continue;
    if (headers[n]) continue;
    headers[n] = normText(
        lines.slice(from, from + 4).join(" ")
    ).replace(/^\d+/, "").slice(0, 120);
}

const questions = await ExtractedQuestion.findAll({
    where: { exam_id: parseInt(examIdStr, 10) },
    order: [["question_number", "ASC"]]
});

console.log("exame | score c/ nº próprio | score máx | melhor nº");

for (const q of questions) {
    const own = prefixScore(
        headers[q.question_number] ?? "",
        q.statement
    );

    let best = null;
    let bestScore = 0;

    for (const [n, t] of Object.entries(headers)) {
        const s = prefixScore(t, q.statement);
        if (s > bestScore) {
            bestScore = s;
            best = parseInt(n, 10);
        }
    }

    const flag = best !== q.question_number ? "  <<<" : "";
    console.log(
        `${String(q.question_number).padStart(3)} | ` +
        `${String(own).padStart(3)} | ` +
        `${String(bestScore).padStart(3)} -> ` +
        `${String(best ?? "?").padStart(3)}${flag}`
    );
}

await sequelize.close();
