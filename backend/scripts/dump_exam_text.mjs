// Dump do PDF de um documento de exame para inspeção.
//
//   node scripts/dump_exam_text.mjs <examId>
//
import fs from "fs";
import "dotenv/config";
import {
    sequelize,
    ExamDocument
} from "../src/models/index.js";
import Pdf from "../src/services/pdfExtractionService.js";

const examId = parseInt(process.argv[2], 10);

const doc = await ExamDocument.findOne({
    where: { exam_id: examId }
});

if (!doc) {
    console.log("documento não encontrado");
    process.exit(1);
}

const { text } = await Pdf.readPdf(doc.file_path);

const lines = text
    .split("\n")
    .map(l => l.trim())
    .filter(Boolean);

const out = `${process.env.TEMP || "/tmp"}/exam${examId}.txt`;
fs.writeFileSync(
    out,
    lines.map((l, i) => `${i}\t${l}`).join("\n")
);
console.log(out, lines.length);
await sequelize.close();
