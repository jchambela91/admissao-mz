import "dotenv/config";
import PdfExtractionService from "../src/services/pdfExtractionService.js";
const { text } = await PdfExtractionService.readPdf("D:/Admissao MZ/Exames/Exames UPLOAD CANDIDO 23.10.2026/FISICA/2025 - 2013/BROCHURA-FISICA-RESOLUCAO-2.pdf");
const lines = text.split("\n");
console.log(lines.slice(Number(process.argv[2]), Number(process.argv[3])).map((l,i)=>`${Number(process.argv[2])+i}\t${JSON.stringify(l)}`).join("\n"));
