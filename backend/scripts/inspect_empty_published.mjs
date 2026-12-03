// Diagnóstico: exames publicados sem questões, com PDFs disponíveis
import "dotenv/config";
import fs from "fs";
import { sequelize } from "../src/models/index.js";
import PdfExtractionService from "../src/services/pdfExtractionService.js";

const [rows] = await sequelize.query(`
SELECT e.id, e.title, e.university_id, e.subject_id, e.year,
       e.total_questions, e.total_marks, e.catalog_only,
       (SELECT COUNT(*) FROM exam_questions x WHERE x.exam_id=e.id) AS q
FROM exams e
WHERE e.status = 'published'
ORDER BY e.id`);

const empty = rows.filter((r) => Number(r.q) === 0);

console.log(`publicados: ${rows.length} | sem questões: ${empty.length}\n`);

const report = [];

for (const exam of empty) {
    const [docs] = await sequelize.query(
        `SELECT id, document_type, file_path, original_name, pages, parsed_answers
         FROM exam_documents WHERE exam_id = ? ORDER BY id`,
        { replacements: [exam.id] }
    );

    const examDoc = docs.find((d) => d.document_type === "exam") || null;
    const keyDoc = docs.find((d) => d.document_type === "answer_key") || null;

    let textLen = null;
    let textSample = null;
    let detected = 0;
    let error = null;

    if (examDoc) {
        const abs = examDoc.file_path?.startsWith("src/")
            ? examDoc.file_path
            : `src/uploads/exams/${examDoc.file_path || examDoc.original_name}`;
        if (!fs.existsSync(abs)) {
            error = "ficheiro em falta: " + abs;
        } else {
            try {
                const { text } = await PdfExtractionService.readPdf(abs);
                textLen = text.length;
                textSample = text.replace(/\s+/g, " ").slice(0, 120);
                detected = PdfExtractionService.extractQuestions(text).length;
            } catch (e) {
                error = e.message;
            }
        }
    } else {
        error = "sem PDF de enunciado";
    }

    report.push({
        id: exam.id,
        title: exam.title,
        year: exam.year,
        catalog_only: exam.catalog_only,
        total_questions: exam.total_questions,
        docs: docs.map((d) => d.document_type),
        exam_pdf: examDoc?.original_name || null,
        key: Boolean(keyDoc),
        textLen,
        detected,
        error,
        sample: textSample
    });

    console.log(
        `${String(exam.id).padStart(4)} ${String(exam.title).slice(0, 55).padEnd(55)}` +
        ` docs=${docs.map((d) => d.document_type[0]).join("")} ` +
        `key=${keyDoc ? "Y" : "N"} txt=${textLen ?? "-"} q=${detected}` +
        (error ? ` ERRO=${error}` : "")
    );
}

fs.writeFileSync(".scratch/empty-published.json", JSON.stringify(report, null, 1));

const noPdf = report.filter((r) => r.error && r.error.startsWith("sem PDF"));
const missing = report.filter((r) => r.error && r.error.startsWith("ficheiro"));
const noText = report.filter((r) => !r.error && (r.textLen ?? 0) < 50);
const parsed = report.filter((r) => !r.error && r.detected > 0);

console.log(`\nsem PDF: ${noPdf.length} | ficheiro em falta: ${missing.length} | sem texto (scan): ${noText.length} | com questões extraíveis: ${parsed.length}`);
process.exit(0);
