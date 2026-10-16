// Mostra questões (enunciado + opções + correcta) para
// inspecção manual contra a brochura.
// Uso: node scripts/show_answers.mjs <exam_id> <n1,n2,...>
import "dotenv/config";
import { sequelize, ExtractedQuestion, ExtractedQuestionOption }
    from "../src/models/index.js";

const examId = parseInt(process.argv[2], 10);
const wanted = process.argv[3]
    ? process.argv[3].split(",").map(Number)
    : null;

const questions = await ExtractedQuestion.findAll({
    where: { exam_id: examId },
    include: [{ model: ExtractedQuestionOption, as: "options" }],
    order: [["question_number", "ASC"]]
});

for (const q of questions) {
    if (wanted && !wanted.includes(q.question_number)) continue;

    const correct = q.options
        .filter(o => o.is_correct)
        .map(o => o.option_letter)
        .join("");

    console.log(`\nQ${q.question_number} ` +
        `[correcta=${correct || "—"}]: ` +
        `${q.statement.slice(0, 140).replace(/\n/g, " ")}`);
    console.log("  opções: " + q.options
        .map(o => `${o.option_letter}.${(o.option_text ?? "").slice(0, 25).replace(/\n/g, " ")}`)
        .join(" | "));
}

await sequelize.close();
