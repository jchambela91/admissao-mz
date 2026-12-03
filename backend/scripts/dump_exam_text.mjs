import "dotenv/config";
import { sequelize } from "../src/models/index.js";
import PdfExtractionService from "../src/services/pdfExtractionService.js";

const id = Number(process.argv[2]);
const [docs] = await sequelize.query(
  `SELECT id, document_type, file_path, original_name FROM exam_documents WHERE exam_id = ?`,
  { replacements: [id] }
);
for (const d of docs) {
  const abs = d.file_path?.startsWith("src/") ? d.file_path : `src/uploads/exams/${d.file_path || d.original_name}`;
  console.log(`\n===== ${d.document_type} ${abs}`);
  try {
    const { text, pages } = await PdfExtractionService.readPdf(abs);
    console.log(`pages=${pages} chars=${text.length}`);
    console.log(text.slice(0, 4000));
  } catch (e) {
    console.log("ERRO:", e.message);
  }
}
process.exit(0);
