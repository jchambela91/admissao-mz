import "dotenv/config";
import { sequelize, ExamQuestion, Question, QuestionOption } from "../src/models/index.js";
const pairs = [[453,1],[434,1],[520,1],[526,1],[302,1],[302,2],[160,1],[214,1],[531,1],[531,2],[221,1],[195,1],[317,1]];
for (const [exam, num] of pairs) {
  const l = await ExamQuestion.findOne({ where: { exam_id: exam, question_number: num } });
  if (!l) { console.log(exam, num, "sem link"); continue; }
  const q = await Question.findByPk(l.question_id, { include: [{ model: QuestionOption, as: "options" }] });
  const c = (q.options||[]).filter(o=>o.is_correct).map(o=>o.option_letter).join(",") || "-";
  console.log(`exam ${exam} Q${num}: correct=${c} | ${q.statement.replace(/\s+/g," ").slice(0,90)}`);
}
await sequelize.close();
