// Dump: primeiras questões de cada PDF de exame (como o
// PDF as numera) + enunciados #17-19 da Química 2019 na BD.
import path from "path";
import { default as Pdf } from "../src/services/pdfExtractionService.js";
import { sequelize, ExtractedQuestion } from "../src/models/index.js";

const DIR = String.raw`D:\Admissao MZ\Exames`;

const FILES = [
    "Fisica_2019.pdf",
    "Quimica_2019.pdf",
    "Matematica_2019.pdf",
    "Matematica_2020_A.pdf",
    "Matematica_2020_B.pdf"
];

// cabeçalho: "12." / "12)" com espaço, ou "12" colado a
// maiúscula (OCR), no início da linha
const HEADER = /^(\d{1,2})([.)]\s|\s+(?=[A-ZÁÉÍÓÚÂÊÔÃÕ]))/;

for (const file of FILES) {
    const { text } = await Pdf.readPdf(path.join(DIR, file));
    const lines = text.split("\n").map(l => l.trim()).filter(Boolean);

    console.log(`\n########## ${file} (${lines.length} linhas)`);

    let shown = 0;
    for (let i = 0; i < lines.length && shown < 8; i++) {
        const m = lines[i].match(HEADER);
        if (!m) continue;
        const n = parseInt(m[1], 10);
        if (n !== shown + 1) continue; // espera 1,2,3... seguidos
        shown++;
        console.log(
            `  Q${n} [${i}]: ${lines[i].slice(0, 120)}`
        );
    }
}

// enunciados da BD para Química 2019 (exam 16)
const qs = await ExtractedQuestion.findAll({
    where: { exam_id: 16, question_number: [17, 18, 19, 28] },
    order: [["question_number", "ASC"]]
});
console.log("\n########## BD exam 16 (Química 2019)");
for (const q of qs) {
    console.log(
        `  #${q.question_number}: ` +
        `${(q.statement || "").replace(/\s+/g, " ").slice(0, 130)}`
    );
}

await sequelize.close();
