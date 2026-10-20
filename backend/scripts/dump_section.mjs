// Dump de uma secção da brochura para ficheiro de texto
// (inspecção manual de formatos de resposta e cabeçalhos).
// Uso: node scripts/dump_section.mjs <ficheiro> <start> <end> [destino]
import "dotenv/config";
import path from "path";
import fs from "fs";
import { default as Pdf }
    from "../src/services/pdfExtractionService.js";

const DIR = String.raw`D:\Admissao MZ\Exames\Respostas`;

const [file, startStr, endStr, out] = process.argv.slice(2);

const { text } = await Pdf.readPdf(path.join(DIR, file));
const lines = text.split("\n").map(l => l.trim()).filter(Boolean);

const start = parseInt(startStr, 10);
const end = parseInt(endStr, 10);

const body = lines
    .slice(start, end)
    .map((l, i) => `${start + i}\t${l}`)
    .join("\n");

if (out) {
    fs.writeFileSync(out, body, "utf8");
    console.log(`escrito: ${out} (${end - start} linhas)`);
} else {
    console.log(body);
}
