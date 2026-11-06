import "dotenv/config";
import { sequelize, Exam } from "../src/models/index.js";
const ids = process.argv.slice(2).map(Number);
for (const id of ids) {
  const e = await Exam.findByPk(id);
  if (e) console.log(`${e.id}\t${e.year}\t${e.subject_id}\t${e.status}\tq=${e.total_questions}\tmarks=${e.total_marks}\tdur=${e.duration_minutes}`);
}
await sequelize.close();
