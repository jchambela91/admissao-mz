// Estado actual: exames, questões extraídas e
// respostas correctas aplicadas.
import "dotenv/config";
import { sequelize, Exam, ExtractedQuestion,
    ExtractedQuestionOption, Subject }
    from "../src/models/index.js";

await sequelize.authenticate();

const exams = await Exam.findAll({
    order: [["id", "ASC"]],
    include: [{ model: Subject, as: "subject" }]
});

console.log("id | ano | estado | titulo | questões | com resposta");

for (const exam of exams) {
    const questions = await ExtractedQuestion.count({
        where: { exam_id: exam.id }
    });

    const answered = await ExtractedQuestion.count({
        where: { exam_id: exam.id },
        include: [{
            model: ExtractedQuestionOption, as: "options",
            required: true,
            where: { is_correct: true }
        }]
    });

    console.log(
        `${exam.id} | ${exam.year} | ${exam.status} | ` +
        `${exam.title} | ${questions} | ${answered}`
    );
}

await sequelize.close();
