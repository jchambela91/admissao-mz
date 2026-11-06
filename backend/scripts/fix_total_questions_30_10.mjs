// =====================================================
// ACERTAR total_questions
//
// Examina os exames em revisão que já têm gabarito
// completo (uma resposta certa por questão, todas com
// enunciado e pelo menos 2 alternativas) mas ficaram
// presos porque o número de questões declarado no exame
// não corresponde às questões realmente extraídas.
//
// Põe total_questions igual ao número de questões que o
// exame tem. Não inventa questões: o exame passa a
// declarar exactamente aquilo que o aluno vai ver.
//
// Uso:
//   node scripts/fix_total_questions_30_10.mjs           (dry-run)
//   node scripts/fix_total_questions_30_10.mjs --apply
// =====================================================

import "dotenv/config";
import fs from "fs";

import { sequelize, Exam } from "../src/models/index.js";

const APPLY = process.argv.includes("--apply");
const MIN_QUESTIONS = 30;

const [rows] = await sequelize.query(`
SELECT e.id, e.title, e.total_questions, e.total_marks,
 (SELECT COUNT(*) FROM exam_questions x WHERE x.exam_id=e.id) q,
 (SELECT COUNT(DISTINCT q.id) FROM exam_questions x JOIN questions q ON q.id=x.question_id
   JOIN question_options o ON o.question_id=q.id AND o.is_correct=1 WHERE x.exam_id=e.id) k,
 (SELECT COUNT(*) FROM exam_questions x JOIN questions q ON q.id=x.question_id
   WHERE x.exam_id=e.id AND (q.statement IS NULL OR TRIM(q.statement)='')) empty_stmt,
 (SELECT COUNT(*) FROM exam_questions x JOIN questions q ON q.id=x.question_id
   WHERE x.exam_id=e.id AND (SELECT COUNT(*) FROM question_options o WHERE o.question_id=q.id) < 2) few_opts,
 (SELECT COUNT(*) FROM exam_questions x JOIN questions q ON q.id=x.question_id
   WHERE x.exam_id=e.id AND q.id IN (SELECT question_id FROM question_options
     WHERE is_correct=1 GROUP BY question_id HAVING COUNT(*) > 1)) multi
FROM exams e
WHERE e.status = 'review'
ORDER BY e.id`);

const ready = rows.filter((r) =>
    Number(r.q) >= MIN_QUESTIONS
    && Number(r.k) === Number(r.q)
    && Number(r.empty_stmt) === 0
    && Number(r.few_opts) === 0
    && Number(r.multi) === 0
    && Number(r.total_marks) > 0
    && Number(r.total_questions) !== Number(r.q)
);

console.log(`revisão: ${rows.length} | a acertar: ${ready.length}\n`);

const backup = [];
const changed = [];

for (const exam of ready) {
    console.log(
        `${String(exam.id).padStart(4)} total_questions ${String(exam.total_questions).padStart(3)} -> ` +
        `${String(exam.q).padStart(3)}  ${String(exam.title).slice(0, 55)}`
    );

    backup.push({
        id: exam.id,
        title: exam.title,
        total_questions: exam.total_questions
    });

    if (APPLY) {
        const model = await Exam.findByPk(exam.id);

        if (!model) continue;

        await model.update({ total_questions: Number(exam.q) });
        changed.push(exam.id);
    }
}

// exames completos que continuam de fora, com o motivo
const others = rows.filter((r) =>
    Number(r.q) > 0
    && Number(r.k) === Number(r.q)
    && !ready.some((item) => item.id === r.id)
);

if (others.length) {
    console.log(`\ncompletos mas fora dos critérios: ${others.length}`);

    for (const r of others) {
        const reasons = [];

        if (Number(r.q) < MIN_QUESTIONS) reasons.push(`só ${r.q} questões`);
        if (Number(r.empty_stmt) > 0) reasons.push(`${r.empty_stmt} sem enunciado`);
        if (Number(r.few_opts) > 0) reasons.push(`${r.few_opts} com <2 alternativas`);
        if (Number(r.multi) > 0) reasons.push(`${r.multi} com várias certas`);
        if (Number(r.total_marks) <= 0) reasons.push("sem pontuação");

        console.log(`  ${String(r.id).padStart(4)} ${String(r.title).slice(0, 50).padEnd(50)} ${reasons.join("; ")}`);
    }
}

fs.mkdirSync(".scratch", { recursive: true });
fs.writeFileSync(
    ".scratch/total-questions-30-10.json",
    JSON.stringify({ backup, changed }, null, 1)
);

console.log(
    APPLY
        ? `\nacertados: ${changed.length}`
        : "\nMODO: dry-run (use --apply)"
);

await sequelize.close();
