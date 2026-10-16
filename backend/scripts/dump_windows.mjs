// Dump de janelas cruas de texto (PDFs de exame e
// brochuras) para perceber a numeração real.
import path from "path";
import { default as Pdf } from "../src/services/pdfExtractionService.js";

const EX_DIR = String.raw`D:\Admissao MZ\Exames`;
const BR_DIR = String.raw`D:\Admissao MZ\Exames\Respostas`;

const WINDOWS = [
    [EX_DIR, "Fisica_2019.pdf", 8, 70, "FÍSICA 2019 PDF — início das questões"],
    [EX_DIR, "Quimica_2019.pdf", 8, 78, "QUÍMICA 2019 PDF — início das questões"],
    [BR_DIR, "BROCHURA-FISICA-RESOLUCAO-2.pdf", 8095, 8160, "BROCHURA FÍSICA 2019 — início secção"],
    [BR_DIR, "Brochura_QUIMICA_2025.pdf", 7240, 7300, "BROCHURA QUÍMICA — blocos Q18/Q19"]
];

for (const [dir, file, from, to, label] of WINDOWS) {
    const { text } = await Pdf.readPdf(path.join(dir, file));
    const lines = text.split("\n").map(l => l.trim()).filter(Boolean);

    console.log(`\n########## ${label}`);
    for (let i = from; i < Math.min(to, lines.length); i++) {
        console.log(`  ${i}: ${lines[i].slice(0, 120)}`);
    }
}
