import "dotenv/config";
import { sequelize, ExamQuestion, Question, QuestionOption } from "../src/models/index.js";
const id = Number(process.argv[2]);
const links = await ExamQuestion.findAll({ where: { exam_id: id }, order: [["question_number","ASC"]], limit: 5 });
for (const l of links) {
  const q = await Question.findByPk(l.question_id, { include: [{ model: QuestionOption, as: "options" }] });
  console.log(`Q${l.question_number} (id ${q.id}): ${q.statement.slice(0,120).replace(/\s+/g," ")}`);
  console.log("   ", (q.options||[]).map(o=>`${o.option_letter})${o.option_text.slice(0,40)}${o.is_correct?"*":""}`).join(" | "));
}
await sequelize.close();
