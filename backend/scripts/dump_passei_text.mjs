import "dotenv/config";
import PdfExtractionService from "../src/services/pdfExtractionService.js";
const p = process.argv[2];
const r = await PdfExtractionService.readPdf(p);
console.log("PAGES:", r.pages, "CHARS:", r.text.length);
console.log(r.text.slice(0, 4000));
