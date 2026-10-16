// Diagnóstico: imprime o bloco de resolução de uma
// questão na brochura (do cabeçalho "N." até "N+1."),
// para perceber por que a resposta não foi extraída.
//
//   node scripts/show_brochure_block.mjs <ficheiro> <linha_inicio_sec> <n>
//
import path from "path";
import Pdf from "../src/services/pdfExtractionService.js";

const DIR = String.raw`D:\Admissao MZ\Exames\Respostas`;

const [file, startStr, nStr] = process.argv.slice(2);
const start = parseInt(startStr, 10);
const n = parseInt(nStr, 10);

const { text } = await Pdf.readPdf(path.join(DIR, file));
const lines = text.split("\n").map(l => l.trim()).filter(Boolean);

// Encontrar o cabeçalho "n." a partir da linha start
let from = -1;
for (let i = start; i < lines.length; i++) {
    if (new RegExp(`^${n}[.)]`).test(lines[i])) {
        from = i;
        break;
    }
}

if (from < 0) {
    console.log(`Cabeçalho ${n}. não encontrado a partir de ${start}`);
    process.exit(0);
}

// Próximo cabeçalho
let to = lines.length;
for (let i = from + 1; i < lines.length; i++) {
    if (/^\d{1,3}[.)]/.test(lines[i]) &&
        parseInt(lines[i], 10) === n + 1) {
        to = i;
        break;
    }
}

console.log(`--- bloco ${n} (linhas ${from}-${to}) ---`);
for (let i = from; i < Math.min(to, from + 60); i++) {
    console.log(`${i}: ${lines[i].slice(0, 90)}`);
}
