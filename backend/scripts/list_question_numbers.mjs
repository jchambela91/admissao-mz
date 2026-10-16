// Lista números e primeiras palavras das questões
// extraídas de um exame.
// Uso: node scripts/list_question_numbers.mjs <exam_id>
import "dotenv/config";
import { sequelize, ExtractedQuestion }
    from "../src/models/index.js";

const examId = parseInt(process.argv[2], 10);

const questions = await ExtractedQuestion.findAll({
    where: { exam_id: examId },
    order: [["question_number", "ASC"]]
});

console.log(
    questions.map(q =>
        `${q.question_number}: ` +
        `${q.statement.slice(0, 60).replace(/\n/g, " ")}`
    ).join("\n")
);

console.log(`\ntotal: ${questions.length}`);

await sequelize.close();
