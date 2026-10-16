// Inspecção rápida: exames existentes, disciplinas e
// camada de texto dos novos PDFs 2019/2020.
import "dotenv/config";
import fs from "fs";
import path from "path";
import { sequelize, Exam, Subject } from "../src/models/index.js";
import { default as Pdf } from "../src/services/pdfExtractionService.js";

// ---------------- DISCIPLINAS ----------------
const subjects = await Subject.findAll({
    where: { id: [1, 2, 33, 34] },
    order: [["id", "ASC"]]
});
console.log("=== DISCIPLINAS ===");
for (const s of subjects) {
    console.log(`  id ${s.id}: ${s.name}`);
}

// ---------------- EXAMES EXISTENTES ----------------
const exams = await Exam.findAll({
    where: { subject_id: [1, 2, 33, 34] },
    order: [["year", "ASC"], ["id", "ASC"]]
});
console.log("\n=== EXAMES EXISTENTES (Mat/Fís/Bio/Quím) ===");
for (const e of exams) {
    console.log(
        `  id ${e.id} | ${e.year} | status ${e.status} | ` +
        `subj ${e.subject_id} | ${e.title}`
    );
}

// ---------------- CAMADA DE TEXTO DOS PDFs ----------------
const DIR = String.raw`D:\Admissao MZ\Exames`;
const FILES = [
    "Biologia_2019.pdf",
    "Fisica_2019.pdf",
    "Matematica_2019.pdf",
    "Matematica_2020_A.pdf",
    "Matematica_2020_B.pdf",
    "Quimica_2019.pdf"
];

console.log("\n=== TEXTO DOS PDFs ===");
for (const file of FILES) {
    const full = path.join(DIR, file);
    try {
        const { text } = await Pdf.readPdf(full);
        const clean = (text || "").trim();
        const sample = clean
            .replace(/\s+/g, " ")
            .slice(0, 220);
        console.log(
            `\n-- ${file}: ${clean.length} caracteres`
        );
        console.log(`   "${sample}..."`);
    } catch (err) {
        console.log(`\n-- ${file}: ERRO ${err.message}`);
    }
}

await sequelize.close();
