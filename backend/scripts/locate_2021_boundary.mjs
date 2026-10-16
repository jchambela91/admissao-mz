// Lista linhas com "2021" na brochura de Matemática
// (à procura do cabeçalho da secção seguinte a 2020B).
import path from "path";
import { default as Pdf } from "../src/services/pdfExtractionService.js";

const DIR = String.raw`D:\Admissao MZ\Exames\Respostas`;
const file = "MAematica-brochura_exames_2013_2025-4-1-1.pdf";

const { text } = await Pdf.readPdf(path.join(DIR, file));
const lines = text.split("\n").map(l => l.trim()).filter(Boolean);

let shown = 0;
for (let i = 14814; i < lines.length && shown < 25; i++) {
    if (lines[i].includes("2021")) {
        console.log(
            `[${i}] ${lines.slice(Math.max(0, i - 1), i + 2).join(" ⏎ ").slice(0, 170)}`
        );
        shown++;
    }
}
console.log(`total a partir de 14814: mostrados ${shown}`);
