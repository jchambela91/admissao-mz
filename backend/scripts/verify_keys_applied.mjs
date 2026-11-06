import "dotenv/config";
import { sequelize, Exam, ExamDocument, ExamQuestion, Question, QuestionOption, ExtractedQuestion, ExtractedQuestionOption } from "../src/models/index.js";

const ids = [531,521,517,511,502,469,484,453,434,405,141,142,158,160,148,159,149,150,529,519,507,448,431,389,364,345,317,303,279,254,221,199,171,530,526,518,513,503,457,441,410,380,363,340,314,298,273,274,216,214,190,520,514,506,497,443,428,388,367,343,319,301,252,250,195,196,169,528,524,515,508,444,365,344,315,302,277,253,219,198];
let problems = 0;
for (const id of ids) {
  const e = await Exam.findByPk(id);
  const links = await ExamQuestion.findAll({ where: { exam_id: id }, include: [{ model: Question, as: "question", include: [{ model: QuestionOption, as: "options" }] }] });
  let one = 0, zero = 0, multi = 0;
  for (const l of links) {
    const c = (l.question?.options || []).filter(o => o.is_correct === true).length;
    if (c === 1) one++; else if (c === 0) zero++; else multi++;
  }
  const docs = await ExamDocument.count({ where: { exam_id: id, document_type: "answer_key" } });
  const flag = (zero || multi || !docs) ? "  <-- ATENÇÃO" : "";
  if (flag) problems++;
  console.log(`${String(id).padEnd(4)} q=${String(links.length).padEnd(3)} com1=${String(one).padEnd(3)} sem=${String(zero).padEnd(2)} multi=${String(multi).padEnd(2)} gab=${docs}  ${e.title.slice(0,50)}${flag}`);
}
console.log("exames com pendências:", problems);
await sequelize.close();
