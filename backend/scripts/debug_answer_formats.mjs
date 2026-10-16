// Depuração 2: contexto à volta de questões sem
// resposta (Química 2019) + comparação de enunciados
// (Física 2019 brochura vs exame extraído).
import path from "path";
import { default as Pdf } from "../src/services/pdfExtractionService.js";
import { sequelize, ExtractedQuestion } from "../src/models/index.js";

const DIR = String.raw`D:\Admissao MZ\Exames\Respostas`;

const cache = new Map();
const getLines = async (file) => {
    if (!cache.has(file)) {
        const { text } = await Pdf.readPdf(path.join(DIR, file));
        cache.set(
            file,
            text.split("\n").map(l => l.trim()).filter(Boolean)
        );
    }
    return cache.get(file);
};

// ---------- QUÍMICA 2019: contexto de questões ----------
const qc = await getLines("Brochura_QUIMICA_2025.pdf");

// procura cabeçalhos "NN." dentro da secção 6521-8576
console.log("===== QUÍMICA 2019 — cabeçalhos e fim de resolução =====");
const wanted = [18, 28, 30, 40, 55];
for (let i = 6521; i < 8576; i++) {
    const m = qc[i].match(/^(\d{1,2})\.\s+\S/);
    if (m && wanted.includes(parseInt(m[1], 10))) {
        const n = parseInt(m[1], 10);
        console.log(`\n--- Q${n} (linha ${i})`);
        console.log(
            qc.slice(i, i + 3)
                .map((l, k) => `  ${i + k}: ${l.slice(0, 130)}`)
                .join("\n")
        );
        // procura o fim da resolução (próx. cabeçalho)
        let j = i + 1;
        while (j < 8576 && !/^\d{1,2}\.\s+\S/.test(qc[j])) j++;
        console.log(`  ... fim em ${j}:`);
        console.log(
            qc.slice(Math.max(i + 1, j - 5), j)
                .map((l, k) =>
                    `  ${Math.max(i + 1, j - 5) + k}: ${l.slice(0, 130)}`
                )
                .join("\n")
        );
    }
}

// ---------- FÍSICA 2019: enunciados brochura vs exame ----------
const fs19 = await getLines("BROCHURA-FISICA-RESOLUCAO-2.pdf");

console.log("\n\n===== FÍSICA 2019 — primeiras questões da brochura =====");
for (let i = 8095; i < 8200; i++) {
    if (/^\d{1,2}\.\s*\S/.test(fs19[i])) {
        console.log(`  [${i}] ${fs19[i].slice(0, 140)}`);
    }
}

const examQs = await ExtractedQuestion.findAll({
    where: { exam_id: 17 },
    order: [["question_number", "ASC"]],
    limit: 4
});
console.log("\n===== FÍSICA 2019 — primeiras questões do EXAME (id 17) =====");
for (const q of examQs) {
    console.log(
        `  #${q.question_number}: ` +
        `${(q.statement || "").replace(/\s+/g, " ").slice(0, 140)}`
    );
}

await sequelize.close();
