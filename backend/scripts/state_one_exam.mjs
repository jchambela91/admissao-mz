import "dotenv/config";
import { sequelize, Exam, ExamDocument, ExamQuestion, Question, QuestionOption, Topic, ExtractedQuestion, ExtractedQuestionOption, ExamExtractionJob } from "../src/models/index.js";
const ids = [531, 521, 511, 502, 469, 453, 434, 423, 405, 124, 125, 127, 141, 148, 149, 536, 538, 539, 540, 541, 537, 542, 565, 564, 529, 519, 507, 448, 431, 389, 364, 345, 317, 303, 199, 171, 528, 524, 515, 508, 444, 365, 344, 315, 302, 277, 253, 219, 198, 167];
for (const id of ids) {
  const e = await Exam.findByPk(id);
  if (!e) continue;
  const links = await ExamQuestion.findAll({ where: { exam_id: id } });
  let withCorrect = 0, optionCount = 0;
  for (const l of links) {
    const opts = await QuestionOption.findAll({ where: { question_id: l.question_id } });
    optionCount += opts.length;
    if (opts.filter(o => o.is_correct).length === 1) withCorrect++;
  }
  const docs = await ExamDocument.findAll({ where: { exam_id: id } });
  const eq = await ExtractedQuestion.count({ where: { exam_id: id } });
  const eqc = await ExtractedQuestionOption.count({ where: { is_correct: true }, include: [{ model: ExtractedQuestion, as: "question", where: { exam_id: id } }] }).catch(()=>0);
  console.log(`${id}\t${e.subject_id}\t${e.year}\t${e.status}\tlinks=${links.length}\twithCorrect=${withCorrect}\topts=${optionCount}\teq=${eq}\teqCorrect=${eqc}\tdocs=${docs.map(d=>d.document_type+"("+d.status+")").join(",")||"-"}\t${e.title}`);
}
await sequelize.close();
