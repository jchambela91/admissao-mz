import "dotenv/config";
import { sequelize, ExamDocument } from "../src/models/index.js";
const docs = await ExamDocument.findAll({ where: { exam_id: process.argv.slice(2).map(Number) } });
for (const d of docs) console.log(JSON.stringify({id:d.id,exam_id:d.exam_id,file_name:d.file_name,original_name:d.original_name,file_path:d.file_path,type:d.document_type,status:d.status,pages:d.pages,parsed:d.parsed_answers?.slice(0,300)}, null, 1));
await sequelize.close();
