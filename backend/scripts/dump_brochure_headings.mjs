// Dump de candidatos a CABEÇALHO DE SECÇÃO nas brochuras:
// linhas que combinam disciplina + ano ("Exame de
// Matemática de 2017", "BIOLOGIA 2018", ...). Serve para
// afinar a deteção automática de secções do upload em
// massa (bulkUploadService).
//
// Uso:  node scripts/dump_brochure_headings.mjs [ficheiro.pdf]
// =====================================

import path from "path";
import { default as Pdf } from "../src/services/pdfExtractionService.js";

const DIR = String.raw`D:\Admissao MZ\Exames\Respostas`;

const DISCIPLINES = [
    "matematica", "fisica", "quimica", "biologia",
    "portugues", "inglês", "ingles", "historia",
    "geografia", "educacao", "filosofia"
];

const args = process.argv.slice(2);
const files = args.length
    ? args
    : [
        "Brochura_QUIMICA_2025.pdf",
        "Brochura-de-exames-resolvidos_UEM_Biologia_2013-2025.pdf",
        "BROCHURA-FISICA-RESOLUCAO-2.pdf",
        "MAematica-brochura_exames_2013_2025-4-1-1.pdf"
    ];

for (const file of files) {
    const full = path.isAbsolute(file) ? file : path.join(DIR, file);
    const { text } = await Pdf.readPdf(full);
    const lines = text
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean);

    console.log(`\n########## ${file} — ${lines.length} linhas`);

    for (let i = 0; i < lines.length; i++) {
        const low = lines[i].toLowerCase();

        const hasDiscipline = DISCIPLINES.some((d) => low.includes(d));
        const hasYear = /(^|\D)(19|20)\d{2}(\D|$)/.test(lines[i]);

        if (hasDiscipline && hasYear && lines[i].length <= 120) {
            console.log(`  [${i}] ${lines[i]}`);
        }
    }
}
