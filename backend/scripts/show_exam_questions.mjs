// Diagnóstico: mostra a numeração e estado das
// questões extraídas de um exame.
//
//   node scripts/show_exam_questions.mjs <examId>
//
import "dotenv/config";
import {
    sequelize,
    ExtractedQuestion,
    ExtractedQuestionOption
} from "../src/models/index.js";

const examId = parseInt(process.argv[2], 10);

const questions = await ExtractedQuestion.findAll({
    where: { exam_id: examId },
    include: [{ model: ExtractedQuestionOption, as: "options" }],
    order: [["question_number", "ASC"]]
});

console.log(`exam ${examId}: ${questions.length} questões`);

let semResposta = 0;
for (const q of questions) {
    const correct = q.options.find(o => o.is_correct);
    if (!correct) semResposta++;
}

console.log(`sem resposta marcada: ${semResposta}`);
console.log(
    "números: " +
    questions.map(q => q.question_number).join(",")
);

await sequelize.close();
