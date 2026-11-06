import "dotenv/config";
import PdfExtractionService from "../src/services/pdfExtractionService.js";
const { text } = await PdfExtractionService.readPdf("D:/Admissao MZ/Exames/Exames UPLOAD CANDIDO 23.10.2026/FISICA/2025 - 2013/BROCHURA-FISICA-RESOLUCAO-2.pdf");
const lines = text.split("\n");
const start = Number(process.argv[2]);
const end = Number(process.argv[3]);
console.log(lines.slice(start+1, end).join("\n").slice(0, Number(process.argv[4]||6000)));
