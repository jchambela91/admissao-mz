// Dump textual das brochuras de respostas para
// inspeção em /tmp (debug do apply_brochure_answers).
import fs from "fs";
import path from "path";
import Pdf from "../src/services/pdfExtractionService.js";

const DIR = String.raw`D:\Admissao MZ\Exames\Respostas`;

// Em Windows o node resolve "/tmp" para a raiz do
// disco, mas o bash do Git usa %TEMP% — por isso o
// destino é %TEMP% (o mesmo que o bash vê como /tmp).
const TMP = process.env.TEMP || "/tmp";

const jobs = [
    ["BROCHURA-FISICA-RESOLUCAO-2.pdf", `${TMP}/fis_all.txt`],
    ["MAematica-brochura_exames_2013_2025-4-1-1.pdf", `${TMP}/mat_all.txt`],
    ["Brochura_QUIMICA_2025.pdf", `${TMP}/qui_all.txt`],
    ["Brochura-de-exames-resolvidos_UEM_Biologia_2013-2025.pdf", `${TMP}/bio_all.txt`]
];

for (const [pdf, out] of jobs) {

    const { text } = await Pdf.readPdf(path.join(DIR, pdf));

    const lines = text
        .split("\n")
        .map(l => l.trim())
        .filter(Boolean);

    fs.writeFileSync(
        out,
        lines.map((l, i) => `${i}\t${l}`).join("\n")
    );

    console.log(out, lines.length);

}
