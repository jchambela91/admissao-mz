import "dotenv/config";
import PdfExtractionService from "../src/services/pdfExtractionService.js";
const r = await PdfExtractionService.readPdf(process.argv[2]);
console.log("PAGES:", r.pages, "CHARS:", r.text.length);
console.log(r.text.slice(0, Number(process.argv[3] || 2500)));
