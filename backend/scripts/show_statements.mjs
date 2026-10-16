// Diagnóstico: mostra enunciado (início) e nº de cada
// questão extraída de um exame, para detectar
// sobre-segmentação / numeração fantasma.
//
//   node scripts/show_statements.mjs <examId> [de] [ate]
//
import "dotenv/config";
import {
    sequelize,
    ExtractedQuestion
} from "../src/models/index.js";

const examId = parseInt(process.argv[2], 10);
const de = parseInt(process.argv[3] || "1", 10);
const ate = parseInt(process.argv[4] || "60", 10);

const questions = await ExtractedQuestion.findAll({
    where: { exam_id: examId },
    order: [["question_number", "ASC"]]
});

for (const q of questions) {
    if (q.question_number < de || q.question_number > ate) {
        continue;
    }
    const st = (q.statement || "").replace(/\s+/g, " ").slice(0, 80);
    console.log(`${String(q.question_number).padStart(2)}: ${st}`);
}

await sequelize.close();
