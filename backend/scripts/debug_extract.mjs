// Depuração: mostra detecções de cabeçalho e de resposta
// dentro de uma secção, com o `current` em vigor.
// Uso: node scripts/debug_extract.mjs <ficheiro> <start> <end>
import "dotenv/config";
import path from "path";
import { default as Pdf }
    from "../src/services/pdfExtractionService.js";

const DIR = String.raw`D:\Admissao MZ\Exames\Respostas`;

const RESPONSE_PATTERNS = [
    /resposta\s*:\s*[“"”]?\s*\(?s*\s*([A-E])\b/i,
    /resposta\s+([A-E])\b/i,
    /^sol\.?\s*:\s*([A-E])\b/i,
    /res\s*p?\s*ost\s*a\s*certa\s*[ée]\s*([A-E])/i,
    /alternativa\s+correcta\s*[ée]\s*([A-E])/i
];

const QUESTION_START = /^(\d{1,3})([.)]|\s+(?=[A-Za-zÀ-ÿ"“(])|(?=[A-ZÁÉÍÓÚÂÊÔÃÕ]))/;

const [file, startStr, endStr] = process.argv.slice(2);
const start = parseInt(startStr, 10);
const end = parseInt(endStr, 10);

const { text } = await Pdf.readPdf(path.join(DIR, file));
const lines = text.split("\n").map(l => l.trim()).filter(Boolean);

let current = null;
let lastAnswered = 0;
let headers = 0;
let answers = 0;

for (let i = start; i < end; i++) {
    const line = lines[i];
    if (!line) continue;

    const isLongLine = line.length >= 25;
    const match = isLongLine
        ? line.match(QUESTION_START)
        : line.match(/^(\d{1,3})[.)]$/);

    if (match) {
        const number = parseInt(match[1], 10);
        if (number >= 1 && number <= 60 &&
            (current === null || number > lastAnswered)) {
            current = number;
            headers++;
            if (process.env.VERBOSE) {
                console.log(`H ${i}: current=${number} ` +
                    `"${line.slice(0, 50)}"`);
            }
        } else if (process.env.VERBOSE) {
            console.log(`h ${i}: REJEITADO ${number} ` +
                `(last=${lastAnswered}) "${line.slice(0, 40)}"`);
        }
    }

    for (const p of RESPONSE_PATTERNS) {
        const f = line.match(p);
        if (f && current !== null) {
            answers++;
            console.log(
                `A ${i}: q=${current} -> ${f[1]} ` +
                `"${line.slice(0, 50)}"`
            );
            lastAnswered = current;
            break;
        }
    }
}

console.log(`\nheaders: ${headers} | respostas registadas: ${answers}`);
