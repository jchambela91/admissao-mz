// Diagnóstico: imprime o bloco de uma questão a partir
// de um dump de texto (line<TAB>text), de um cabeçalho
// "n." ao próximo. Mais rápido que reaprocessar o PDF.
//
//   node scripts/show_block.mjs <dump> <linha_inicio> <n> [linhas]
//
import fs from "fs";

const [dump, startStr, nStr, maxStr] = process.argv.slice(2);
const start = parseInt(startStr, 10);
const n = parseInt(nStr, 10);
const max = parseInt(maxStr || "60", 10);

const raw = fs.readFileSync(dump, "utf8");
const lines = raw
    .split("\n")
    .map(l => {
        const t = l.indexOf("\t");
        return t < 0 ? "" : l.slice(t + 1);
    });

let from = -1;
for (let i = start; i < lines.length; i++) {
    if (new RegExp(`^${n}[.)]`).test(lines[i])) {
        from = i;
        break;
    }
}

if (from < 0) {
    console.log(`cabeçalho ${n}. não encontrado a partir de ${start}`);
    process.exit(0);
}

let to = lines.length;
for (let i = from + 1; i < lines.length; i++) {
    if (/^\d{1,3}[.)]/.test(lines[i]) &&
        parseInt(lines[i], 10) === n + 1) {
        to = i;
        break;
    }
}

console.log(`--- bloco ${n} (linhas ${from}-${to}) ---`);
for (let i = from; i < Math.min(to, from + max); i++) {
    console.log(`${i}: ${lines[i].slice(0, 95)}`);
}
if (to - from > max) {
    console.log(`... (${to - from - max} linhas omitidas)`);
    for (let i = Math.max(from + max, to - 12); i < to; i++) {
        console.log(`${i}: ${lines[i].slice(0, 95)}`);
    }
}
