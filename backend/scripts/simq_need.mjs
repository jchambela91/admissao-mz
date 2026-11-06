// =====================================================
// OCR DOS RECORTES DAS QUESTÕES COM PROBLEMA
//
// O relatório do importador (report.json) indica as
// questões que não podem ser reconstruídas a partir do
// anexo. Este script escreve a lista dessas questões em
// need.json; o OCR desses recortes (ocr_simq_crops.py
// --need) permite procurar a mesma pergunta noutro
// exame da base.
//
// Uso:
//   node scripts/simq_need.mjs
// =====================================

import fs from "fs";

const report = JSON.parse(fs.readFileSync(".scratch/simq/report.json", "utf8"));

const need = {};
for (const sim of report) {
    if (!sim.problemas.length) continue;
    need[String(sim.simulado).padStart(2, "0")] = [
        ...new Set(sim.problemas.map((problem) => problem.number))
    ].sort((a, b) => a - b);
}

const total = Object.values(need).reduce((sum, list) => sum + list.length, 0);
console.log(`simulados com problemas: ${Object.keys(need).length} | questões: ${total}`);
for (const [sim, numbers] of Object.entries(need)) {
    console.log(`  ${sim}: ${numbers.join(",")}`);
}

fs.writeFileSync(".scratch/simq/need.json", JSON.stringify(need, null, 1));
