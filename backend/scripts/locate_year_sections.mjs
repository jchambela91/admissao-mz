// Localiza nas brochuras as secções dos exames de 2019
// e 2020: imprime número de linha + contexto para cada
// ocorrência de ano em cabeçalhos prováveis.
import path from "path";
import { default as Pdf } from "../src/services/pdfExtractionService.js";

const DIR = String.raw`D:\Admissao MZ\Exames\Respostas`;

const FILES = [
    "Brochura_QUIMICA_2025.pdf",
    "Brochura-de-exames-resolvidos_UEM_Biologia_2013-2025.pdf",
    "BROCHURA-FISICA-RESOLUCAO-2.pdf",
    "MAematica-brochura_exames_2013_2025-4-1-1.pdf"
];

// Cabeçalho provável de secção: linha que CONTÉM o ano
// e termos de exame, ou ano isolado.
const HEADER = /(exame|correc|resolu|admiss|quest|prova|\b20\d\d\b)/i;

for (const file of FILES) {
    const { text } = await Pdf.readPdf(path.join(DIR, file));
    const lines = text
        .split("\n")
        .map(l => l.trim())
        .filter(Boolean);

    console.log(`\n########## ${file} — ${lines.length} linhas`);

    const years = process.argv.slice(2).length
        ? process.argv.slice(2).map(Number)
        : [2019, 2020];

    for (const year of years) {
        const hits = [];

        for (let i = 0; i < lines.length; i++) {
            if (lines[i].includes(String(year))) {
                hits.push(i);
            }
        }

        console.log(
            `\n--- ${year}: ${hits.length} ocorrências`
        );

        for (const i of hits.slice(0, 30)) {
            const ctx = lines
                .slice(Math.max(0, i - 1), i + 3)
                .join(" ⏎ ")
                .slice(0, 160);
            console.log(`  [${i}] ${ctx}`);
        }

        if (hits.length > 30) {
            console.log(`  ... +${hits.length - 30} restantes`);
        }
    }
}
