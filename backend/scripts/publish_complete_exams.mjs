// =====================================================
// PUBLICAR EXAMES COM CORREÇÃO COMPLETA
//
// Critérios (todos obrigatórios):
//   - estado "review"
//   - enunciado em todas as questões
//   - exactamente uma alternativa correcta por questão
//   - pelo menos 2 alternativas por questão
//   - nº de questões extraídas >= total_questions
//   - total_questions >= 30 (evita provas truncadas)
//   - total_marks > 0
//
// A publicação passa pelo ExamService.publish (validações
// da aplicação: gabarito completo, pontuação, etc.).
//
// Uso:
//   node scripts/publish_complete_exams.mjs           (dry-run)
//   node scripts/publish_complete_exams.mjs --apply
// =====================================================

import "dotenv/config";
import fs from "fs";

import { sequelize } from "../src/models/index.js";
import ExamService from "../src/services/examService.js";

const APPLY = process.argv.includes("--apply");

const [rows] = await sequelize.query(`
SELECT e.id, e.title, e.status, e.total_questions, e.total_marks,
 (SELECT COUNT(*) FROM exam_questions x WHERE x.exam_id=e.id) AS q,
 (SELECT COUNT(DISTINCT q.id)
    FROM exam_questions x
    JOIN questions q ON q.id = x.question_id
    JOIN question_options o ON o.question_id = q.id AND o.is_correct = 1
   WHERE x.exam_id = e.id) AS nkeys,
 (SELECT COUNT(*)
    FROM exam_questions x
    JOIN questions q ON q.id = x.question_id
   WHERE x.exam_id = e.id
     AND (q.statement IS NULL OR TRIM(q.statement) = '')) AS empty_stmt,
 (SELECT COUNT(*)
    FROM exam_questions x
    JOIN questions q ON q.id = x.question_id
   WHERE x.exam_id = e.id
     AND (SELECT COUNT(*) FROM question_options o WHERE o.question_id = q.id) < 2) AS few_opts,
 (SELECT COUNT(*)
    FROM exam_questions x
    JOIN questions q ON q.id = x.question_id
   WHERE x.exam_id = e.id
     AND q.id IN (SELECT question_id FROM question_options
                   WHERE is_correct = 1 GROUP BY question_id HAVING COUNT(*) > 1)) AS multi
FROM exams e
WHERE e.status = 'review'
ORDER BY e.id`);

const eligible = rows.filter((r) =>
    Number(r.q) > 0
    && Number(r.nkeys) >= Number(r.q)
    && Number(r.empty_stmt) === 0
    && Number(r.few_opts) === 0
    && Number(r.multi) === 0
    && Number(r.q) >= Number(r.total_questions)
    && Number(r.total_questions) >= 30
    && Number(r.total_marks) > 0
);

const rejected = rows.filter((r) => !eligible.includes(r));

console.log(`revisão: ${rows.length} | elegíveis: ${eligible.length} | fora dos critérios: ${rejected.length}\n`);

const results = [];

for (const exam of eligible) {
    if (!APPLY) {
        console.log(`DRY ${String(exam.id).padStart(4)} ${exam.total_questions}q ${String(exam.title).slice(0, 60)}`);
        results.push({ id: exam.id, title: exam.title, status: "dry" });
        continue;
    }

    try {
        await ExamService.publish(exam.id);
        console.log(`OK  ${String(exam.id).padStart(4)} ${exam.total_questions}q ${String(exam.title).slice(0, 60)}`);
        results.push({ id: exam.id, title: exam.title, status: "published" });
    } catch (error) {
        console.log(`ERRO ${String(exam.id).padStart(4)} ${exam.title} — ${error.message}`);
        results.push({ id: exam.id, title: exam.title, status: "error", error: error.message });
    }
}

console.log("\nfora dos critérios (continua em revisão):");
for (const r of rejected.sort((a, b) => Number(b.q) - Number(a.q))) {
    const reasons = [];
    if (Number(r.q) === 0) reasons.push("sem questões");
    if (Number(r.nkeys) < Number(r.q)) reasons.push(`gabarito ${r.nkeys}/${r.q}`);
    if (Number(r.empty_stmt) > 0) reasons.push(`${r.empty_stmt} sem enunciado`);
    if (Number(r.few_opts) > 0) reasons.push(`${r.few_opts} com <2 opções`);
    if (Number(r.multi) > 0) reasons.push(`${r.multi} com várias correctas`);
    if (Number(r.q) < Number(r.total_questions)) reasons.push(`só ${r.q}/${r.total_questions} questões`);
    if (Number(r.total_questions) < 30) reasons.push(`prova pequena (${r.total_questions})`);
    if (Number(r.total_marks) <= 0) reasons.push("sem pontuação");
    console.log(`  ${String(r.id).padStart(4)} ${String(r.title).slice(0, 52).padEnd(52)} ${reasons.join("; ")}`);
}

fs.writeFileSync(".scratch/publish-complete.json", JSON.stringify({ eligible: results, rejected }, null, 1));

const published = results.filter((r) => r.status === "published").length;
console.log(`\n${APPLY ? `publicados: ${published}` : "MODO: dry-run (use --apply)"}`);
console.log(`erros: ${results.filter((r) => r.status === "error").length}`);

await sequelize.close();
