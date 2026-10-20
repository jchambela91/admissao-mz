// ALINHAMENTO POR TEXTO — enunciado vs brochura
//
// Para cada questão do exame (PDF original), compara os
// primeiros caracteres normalizados com o cabeçalho da
// brochura de cada número. Devolve (nº brochura - nº
// exame) para localizar desalinhos.
//
// Uso: node scripts/align_by_text.mjs <exame.pdf> <brochura.pdf> <start> <end>
import "dotenv/config";
import path from "path";
import { default as Pdf }
    from "../src/services/pdfExtractionService.js";

const [examFile, broFile, startStr, endStr] =
    process.argv.slice(2);

const norm = (s) =>
    s.toLowerCase()
        .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]/g, "");

// --- brochura: cabeçalhos "NN. texto" -> {n: texto}
const { text: broText } =
    await Pdf.readPdf(path.resolve(broFile));
const broLines = broText.split("\n")
    .map(l => l.trim()).filter(Boolean);

const broHeaders = {};
const H = /^(\d{1,3})[.)]$/;              // "1." sozinho
const H2 = /^(\d{1,3})[.)]\s*(\S.*)$/;  // "1. texto"

for (let i = parseInt(startStr, 10);
     i < parseInt(endStr, 10); i++) {
    const line = broLines[i] ?? "";
    let n = null;
    let from = i + 1;

    const m2 = line.match(H2);
    const m1 = line.match(H);

    if (m2) {
        n = parseInt(m2[1], 10);
        from = i; // o texto começa na própria linha
    } else if (m1) {
        n = parseInt(m1[1], 10);
    }

    if (n === null || n < 1 || n > 70) continue;
    if (broHeaders[n]) continue;

    broHeaders[n] = norm(
        broLines.slice(from, from + 4).join(" ")
    )
        // remove o número do cabeçalho para a comparação
        // de prefixo não começar por um dígito
        .replace(/^\d+/, "")
        .slice(0, 120);
}

// --- exame: usar extractQuestions (parser corrigido)
const { text: examText } =
    await Pdf.readPdf(path.resolve(examFile));
const questions = Pdf.extractQuestions(examText);

console.log(
    `brochura: ${Object.keys(broHeaders).length} cabeçalhos | ` +
    `exame: ${questions.length} questões\n`
);

const deltas = {};
const missing = [];

for (const q of questions) {
    const probe = norm(q.statement).slice(0, 100);
    if (probe.length < 30) continue;

    let best = null;
    let bestScore = 0;

    for (const [n, text] of Object.entries(broHeaders)) {
        const len = Math.min(probe.length, text.length);
        if (len < 30) continue;
        // prefixo comum
        let k = 0;
        while (k < len && probe[k] === text[k]) k++;
        if (k > bestScore) {
            bestScore = k;
            best = parseInt(n, 10);
        }
    }

    if (best !== null && bestScore >= 40) {
        const d = best - q.question_number;
        deltas[d] = (deltas[d] ?? 0) + 1;
        if (d !== 0) {
            missing.push(
                `${q.question_number}->${best}(${bestScore})`
            );
        }
    } else {
        missing.push(`${q.question_number}?(score=${bestScore})`);
    }
}

console.log("distribuição Δ(brochura-exame):");
for (const [d, c] of Object.entries(deltas).sort()) {
    console.log(`  Δ${d}: ${c}`);
}

console.log(`\ndesalinhados/não encontrados:`);
console.log(missing.join(", ") || "(nenhum)");
