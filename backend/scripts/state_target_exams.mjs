import "dotenv/config";
import { sequelize, Exam, ExamDocument, ExtractedQuestion, ExtractedQuestionOption, ExamQuestion } from "../src/models/index.js";

const SUBJECTS = [2, 47, 11, 23, 6, 20, 21, 32, 18, 19, 24, 26];
const exams = await Exam.findAll({ where: { subject_id: SUBJECTS }, order: [["subject_id","ASC"],["year","ASC"]] });
for (const e of exams) {
  const docs = await ExamDocument.findAll({ where: { exam_id: e.id } });
  const docTypes = docs.map(d => d.document_type).join("+") || "-";
  const eq = await ExtractedQuestion.count({ where: { exam_id: e.id } });
  const opts = await ExtractedQuestionOption.count({ include: [{ model: ExtractedQuestion, as: "question", where: { exam_id: e.id } }] }).catch(()=>"?");
  const correct = await ExtractedQuestionOption.count({ where: { is_correct: true }, include: [{ model: ExtractedQuestion, as: "question", where: { exam_id: e.id } }] }).catch(()=>"?");
  const approved = await ExtractedQuestion.count({ where: { exam_id: e.id, status: "approved" } });
  const linked = await ExamQuestion.count({ where: { exam_id: e.id } });
  console.log(`${e.id}\t${e.subject_id}\t${e.year}\t${e.status}\tq=${e.total_questions}\teq=${eq}\tapproved=${approved}\tlinked=${linked}\tdocs=${docTypes}\t${e.title}`);
}
await sequelize.close();
