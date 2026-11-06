import "dotenv/config";
import { sequelize, Subject, Exam } from "../src/models/index.js";

const subjects = await Subject.findAll({ order: [["id", "ASC"]] });
for (const s of subjects) {
    console.log(`${s.id}\t${s.name}\t${s.code || ""}`);
}
console.log("\n---- EXAMS ----");
const exams = await Exam.findAll({ order: [["year", "ASC"], ["subject_id", "ASC"]] });
for (const e of exams) {
    console.log(`${e.id}\t${e.year}\t${e.subject_id}\t${e.status}\t${e.total_questions}\t${e.title}`);
}
await sequelize.close();
