// Lista cabeçalhos de questão detectados num PDF de exame.
// Uso: node scripts/dump_exam_numbers.mjs <caminho>
import "dotenv/config";
import { default as Pdf }
    from "../src/services/pdfExtractionService.js";

const file = process.argv[2];

const { text } = await Pdf.readPdf(file);
const lines = text.split("\n").map(l => l.trim()).filter(Boolean);

const HEADER = /^(\d{1,3})[.)]/;

for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (l.length < 15) continue;
    const m = l.match(HEADER);
    if (m) {
        const n = parseInt(m[1], 10);
        if (n >= 1 && n <= 70) {
            console.log(`${i}: ${l.slice(0, 65)}`);
        }
    }
}
