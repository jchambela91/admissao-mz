// Detalhe das questões do exame 5 (qualidade da extração)
import "dotenv/config";
import {
    sequelize, ExtractedQuestion, ExtractedQuestionOption
} from "../src/models/index.js";

const qs = await ExtractedQuestion.findAll({
    where: { exam_id: 5 },
    order: [["question_number", "ASC"]],
    include: [{ model: ExtractedQuestionOption, as: "options" }]
});

console.log(`Total questões: ${qs.length}`);
let withCorrect = 0;
let emptyStatement = 0;

for (const q of qs) {
    const st = (q.statement || "").trim();
    if (!st) emptyStatement++;
    const correct = q.options.filter(o => o.is_correct);
    if (correct.length === 1) withCorrect++;
    console.log(
        `#${String(q.question_number).padStart(2)} ` +
        `[${q.status}] opts=${q.options.length} ` +
        `correct=${correct.length} ` +
        `| "${st.replace(/\s+/g, " ").slice(0, 90)}"`
    );
}

console.log(`\ncom exatamente 1 resposta marcada: ${withCorrect}/${qs.length}`);
console.log(`statement vazio: ${emptyStatement}/${qs.length}`);

await sequelize.close();
