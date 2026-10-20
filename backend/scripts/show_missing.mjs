// Para questões SEM resposta, mostra o contexto da
// brochura logo após o enunciado correspondente — para
// perceber por que o padrão de resposta falhou.
//
// Uso: node scripts/show_missing.mjs <exam_id> <ficheiro> <start> <end> <n1,n2,...>
import "dotenv/config";
import path from "path";
import { sequelize, ExtractedQuestion }
    from "../src/models/index.js";
import { default as Pdf }
    from "../src/services/pdfExtractionService.js";

const [examIdStr, file, startStr, endStr, listStr] =
    process.argv.slice(2);

const wanted = listStr.split(",").map(Number);

const normText = (s) =>
    s.toLowerCase()
        .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]/g, "");

const DIR = String.raw`D:\Admissao MZ\Exames\Respostas`;
const { text } = await Pdf.readPdf(path.join(DIR, file));
const lines = text.split("\n").map(l => l.trim()).filter(Boolean);

const start = parseInt(startStr, 10);
const end = parseInt(endStr, 10);

const questions = await ExtractedQuestion.findAll({
    where: { exam_id: parseInt(examIdStr, 10) },
    order: [["question_number", "ASC"]]
});

for (const q of questions) {

    if (!wanted.includes(q.question_number)) continue;

    const probe = normText(q.statement).slice(0, 80);
    let hit = null;

    if (probe.length >= 30) {
        for (let i = start; i < end; i++) {
            const window = normText(
                lines.slice(i, i + 3).join(" ")
            ).slice(0, 160);
            if (window.includes(probe)) {
                hit = i;
                break;
            }
        }
    }

    console.log(`\n######## Q${q.question_number}: ` +
        `${q.statement.slice(0, 80).replace(/\n/g, " ")}`);

    if (hit === null) {
        console.log("  NÃO LOCALIZADA na brochura");
        continue;
    }

    console.log(`  brochura linha ${hit}; 20 linhas depois:`);
    for (let i = hit; i < Math.min(hit + 45, end); i++) {
        const l = lines[i];
        if (/sol|respo|certa|^[A-E]\.|anulad/i.test(l)) {
            console.log(`    ${i}: ${l.slice(0, 95)}`);
        }
    }
}

await sequelize.close();
