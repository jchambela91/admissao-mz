// =====================================================
// VERIFICAÇÃO DO ANEXO DE PROVENIÊNCIA (QUÍMICA)
//
// Compara o OCR de cada recorte de questão com os
// enunciados da base para confirmar que a questão do
// simulado é mesmo a que o anexo indica — e qual é o
// deslocamento da numeração em cada exame.
//
// Uso:
//   node scripts/verify_simq.mjs
// =====================================

import "dotenv/config";
import fs from "fs";

import { sequelize } from "../src/models/index.js";

const normalize = (value) => String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const words = (value) => {
    const list = normalize(value).split(" ").filter((word) => word.length >= 4);
    return new Set(list);
};

/** Quanto do enunciado da base aparece no texto lido. */
function containment(statement, ocr) {
    const target = words(statement);
    if (!target.size) return 0;
    const seen = words(ocr);
    let hit = 0;
    for (const word of target) if (seen.has(word)) hit++;
    return hit / target.size;
}

const [exams] = await sequelize.query(`
SELECT e.id, e.year, e.title
FROM exams e
JOIN subjects s ON s.id = e.subject_id
WHERE e.university_id = 1 AND e.exam_type = 'admission'
  AND s.name LIKE 'Qu%mica%'`);

const examTitle = new Map(exams.map((exam) => [exam.id, normalize(exam.title)]));

function findSourceExam(year, variant) {
    const candidates = exams.filter((exam) => Number(exam.year) === Number(year));
    if (!candidates.length) return null;
    const wanted = variant
        ? `quimica ${variant.toLowerCase()} ${year}`
        : `quimica ${year}`;
    return candidates.find((exam) => examTitle.get(exam.id).endsWith(wanted)) || null;
}

const [rows] = await sequelize.query(`
SELECT x.exam_id, x.question_number, q.statement
FROM exam_questions x
JOIN questions q ON q.id = x.question_id
JOIN exams e ON e.id = x.exam_id
JOIN subjects s ON s.id = e.subject_id
WHERE e.university_id = 1 AND e.exam_type = 'admission'
  AND s.name LIKE 'Qu%mica%'`);

const byExam = new Map();
for (const row of rows) {
    if (!byExam.has(Number(row.exam_id))) byExam.set(Number(row.exam_id), []);
    byExam.get(Number(row.exam_id)).push({
        number: Number(row.question_number),
        statement: String(row.statement || "")
    });
}

const provenance = JSON.parse(fs.readFileSync(".scratch/simq/provenance.json", "utf8"));
const crops = JSON.parse(fs.readFileSync(".scratch/simq/crops.json", "utf8"));

const offsetsByExam = new Map();
const results = [];

for (const [label, data] of Object.entries(crops).sort()) {
    const simNumber = Number(label);
    const sim = Object.values(provenance).find(
        (item) => Number((item.name.match(/_Simulado_(\d+)\.pdf$/i) || [])[1]) === simNumber
    );
    if (!sim) continue;

    for (const [numberRaw, text] of Object.entries(data.crops)) {
        const number = Number(numberRaw);
        const row = sim.rows.find((item) => item.number === number);
        if (!row) continue;

        const exam = findSourceExam(row.year, row.variant);
        if (!exam) continue;

        const candidates = byExam.get(exam.id) || [];
        const ranked = candidates
            .map((candidate) => ({
                ...candidate,
                score: containment(candidate.statement, text)
            }))
            .sort((a, b) => b.score - a.score);

        const best = ranked[0];
        const direct = ranked.find((candidate) => candidate.number === row.original);

        if (!best) continue;

        const offset = row.original - best.number;

        if (!offsetsByExam.has(exam.id)) offsetsByExam.set(exam.id, new Map());
        const counter = offsetsByExam.get(exam.id);
        counter.set(offset, (counter.get(offset) || 0) + 1);

        results.push({
            sim: simNumber,
            number,
            year: row.year,
            variant: row.variant,
            original: row.original,
            best: best.number,
            score: Number(best.score.toFixed(2)),
            directScore: direct ? Number(direct.score.toFixed(2)) : null,
            offset
        });
    }
}

console.log("amostras:", results.length);

for (const [examId, counter] of offsetsByExam) {
    const exam = exams.find((item) => Number(item.id) === Number(examId));
    const list = [...counter.entries()].sort((a, b) => b[1] - a[1]);
    console.log(
        `#${examId} ${exam?.title}: ` +
        list.map(([offset, count]) => `+${offset}x${count}`).join(" ")
    );
}

const weak = results.filter((item) => item.score < 0.6);
console.log(`\namostras fracas (<0.60): ${weak.length}`);
for (const item of weak.slice(0, 25)) {
    console.log(
        `  S${item.sim}/Q${item.number} ${item.year}${item.variant ? " " + item.variant : ""} ` +
        `anexo Q${item.original} -> base Q${item.best} (${item.score})`
    );
}

const agreed = results.filter(
    (item) => item.directScore !== null && item.directScore >= item.score - 0.05
).length;
console.log(`\nconcordância com o número do anexo: ${agreed}/${results.length}`);

fs.writeFileSync(".scratch/simq/verify.json", JSON.stringify(results, null, 1));
await sequelize.close();
