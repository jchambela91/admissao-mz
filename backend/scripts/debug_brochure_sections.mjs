import "dotenv/config";
import PdfExtractionService from "../src/services/pdfExtractionService.js";
const { text } = await PdfExtractionService.readPdf("D:/Admissao MZ/Exames/Exames UPLOAD CANDIDO 23.10.2026/FISICA/2025 - 2013/BROCHURA-FISICA-RESOLUCAO-2.pdf");
const lines = text.split("\n");
for (let i=0;i<lines.length;i++){
  if (/Resolu/.test(lines[i]) && /20\d\d/.test(lines[i]) && lines[i].trim().length < 120) {
    console.log(i, JSON.stringify(lines[i]));
  }
}
