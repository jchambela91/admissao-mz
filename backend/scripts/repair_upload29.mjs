// =====================================================
// REPARAÇÃO APÓS IMPORTAÇÃO DE 29-10-2026
//
// A importação correu a extração em exames que já
// existiam e substituiu `total_questions` pelo número
// de questões extraídas (parcial), além de mudar o
// estado para "review".
//
// Este script:
//   1. apaga as questões extraídas criadas hoje para
//      exames que já tinham questões na BD (mantém as
//      dos simulados novos);
//   2. repõe total_questions com o valor anterior:
//      snapshot de .scratch/publish-complete.json ou,
//      quando não existe, o nº de exam_questions
//      (os exames publicados tinham total = questões).
//
// Uso:
//   node scripts/repair_upload29.mjs           (dry-run)
//   node scripts/repair_upload29.mjs --apply
// =====================================

import "dotenv/config";
import fs from "fs";
import { sequelize } from "../src/models/index.js";

const APPLY = process.argv.includes("--apply");

const snapshot = JSON.parse(
    fs.readFileSync(".scratch/publish-complete.json", "utf8")
);

const previousTotal = new Map();
for (const row of [...snapshot.eligible, ...snapshot.rejected]) {
    if (Number.isFinite(Number(row.total_questions))) {
        previousTotal.set(Number(row.id), Number(row.total_questions));
    }
}

const [mocks] = await sequelize.query(`
SELECT id, title, total_questions FROM exams
WHERE exam_type = 'mock' AND university_id = 1`);

const mockIds = mocks.map((row) => Number(row.id));
const mockList = mockIds.length ? mockIds.join(",") : "0";

const [[extracted]] = await sequelize.query(`
SELECT COUNT(*) n FROM extracted_questions
WHERE created_at >= CURDATE() AND exam_id NOT IN (${mockList})`);

const [[options]] = await sequelize.query(`
SELECT COUNT(*) n FROM extracted_question_options o
JOIN extracted_questions q ON q.id = o.extracted_question_id
WHERE q.created_at >= CURDATE() AND q.exam_id NOT IN (${mockList})`);

const [rows] = await sequelize.query(`
SELECT e.id, e.title, e.status, e.total_questions tq,
 (SELECT COUNT(*) FROM exam_questions x WHERE x.exam_id = e.id) q
FROM exams e
WHERE DATE(e.updated_at) = CURDATE() AND e.exam_type <> 'mock'
ORDER BY e.id`);

const plan = rows.map((row) => {
    const q = Number(row.q);
    const fromSnapshot = previousTotal.get(Number(row.id));
    return {
        ...row,
        q,
        restore: fromSnapshot !== undefined ? fromSnapshot : q
    };
});

const [mockCounts] = await sequelize.query(`
SELECT e.id, e.total_questions tq,
 (SELECT COUNT(*) FROM extracted_questions q WHERE q.exam_id = e.id) ex
FROM exams e WHERE e.id IN (${mockList})`);

console.log(`simulados: ${mocks.length}`);
console.log(`questões extraídas parciais a apagar: ${extracted.n} (${options.n} alternativas)`);
console.log(`exames tocados hoje: ${plan.length}`);
console.log(`  com valor do snapshot: ${plan.filter((p) => previousTotal.has(Number(p.id))).length}`);

for (const row of plan) {
    if (Number(row.tq) !== row.restore) {
        console.log(`  #${row.id} ${row.tq} -> ${row.restore} (q=${row.q}) ${row.title.slice(0, 46)}`);
    }
}

if (!APPLY) {
    console.log("MODO: dry-run (use --apply)");
    await sequelize.close();
    process.exit(0);
}

await sequelize.query(`
DELETE o FROM extracted_question_options o
JOIN extracted_questions q ON q.id = o.extracted_question_id
WHERE q.created_at >= CURDATE() AND q.exam_id NOT IN (${mockList})`);

await sequelize.query(`
DELETE FROM extracted_questions
WHERE created_at >= CURDATE() AND exam_id NOT IN (${mockList})`);

await sequelize.query(`
DELETE j FROM exam_extraction_jobs j
JOIN exam_documents d ON d.id = j.exam_document_id
WHERE j.created_at >= CURDATE() AND d.exam_id NOT IN (${mockList})`);

let changed = 0;
for (const row of plan) {
    if (Number(row.tq) === row.restore) continue;
    await sequelize.query(
        "UPDATE exams SET total_questions = ? WHERE id = ?",
        { replacements: [row.restore, row.id] }
    );
    changed++;
}

for (const row of mockCounts) {
    await sequelize.query(
        "UPDATE exams SET total_questions = ?, status = 'review' WHERE id = ?",
        { replacements: [row.ex, row.id] }
    );
}

console.log(`\nreparados: ${changed} | simulados com questões extraídas: ${mockCounts.length}`);

await sequelize.close();
