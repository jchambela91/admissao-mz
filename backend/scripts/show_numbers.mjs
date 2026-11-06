import "dotenv/config";
import { sequelize, ExamQuestion, ExtractedQuestion } from "../src/models/index.js";
for (const id of process.argv.slice(2).map(Number)) {
  const links = await ExamQuestion.findAll({ where: { exam_id: id }, order: [["question_number","ASC"]], attributes: ["question_number"] });
  const eq = await ExtractedQuestion.findAll({ where: { exam_id: id }, order: [["question_number","ASC"]], attributes: ["question_number"] });
  const nums = (arr) => arr.map(x=>x.question_number).join(",");
  console.log(`exam ${id}: links[${links.length}] ${nums(links)}`);
  console.log(`exam ${id}: eq[${eq.length}] ${nums(eq)}`);
}
await sequelize.close();
