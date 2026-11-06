// =====================================================
// APONTAR AS PROVAS DIGITALIZADAS PARA O PDF COM OCR
//
// scripts/add_ocr_text_layer.py gera, para cada prova que
// era só imagem, um PDF igual mas com uma camada de texto
// invisível por palavra. Este script substitui o
// documento servido ao aluno por esse ficheiro, guardando
// o caminho antigo num backup para poder reverter.
//
// Uso:
//   node scripts/apply_ocr_layer.mjs            (simulação)
//   node scripts/apply_ocr_layer.mjs --apply    (grava)
//   node scripts/apply_ocr_layer.mjs --revert   (repõe)
// =====================================================

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

import mysql from "mysql2/promise";

const BACKEND = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

const DIR = path.join(BACKEND, "src", "uploads", "ocr-layer");
const BACKUP = path.join(BACKEND, ".scratch", "ocr-layer-backup.json");

const args = process.argv.slice(2);
const APPLY = args.includes("--apply");
const REVERT = args.includes("--revert");

const db = await mysql.createConnection({
    host: process.env.DB_HOST || "localhost",
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME || "admissao-mz"
});

const backup = fs.existsSync(BACKUP)
    ? JSON.parse(fs.readFileSync(BACKUP, "utf8"))
    : {};

// =====================================================
// REVERTER
// =====================================================

if (REVERT) {
    let restored = 0;

    for (const [documentId, saved] of Object.entries(backup)) {
        await db.query(
            "UPDATE exam_documents SET file_path = ?, file_size = ?, updated_at = NOW() WHERE id = ?",
            [saved.file_path, saved.file_size, documentId]
        );
        restored += 1;
    }

    console.log(`${restored} documentos repostos ao PDF original.`);
    await db.end();
    process.exit(0);
}

// =====================================================
// APLICAR
// =====================================================

if (!fs.existsSync(DIR)) {
    console.log("Sem pasta", DIR);
    await db.end();
    process.exit(1);
}

const files = fs
    .readdirSync(DIR)
    .filter((name) => name.toLowerCase().endsWith(".pdf"));

const applied = [];
const skipped = [];

for (const name of files) {
    const match = name.match(/^(\d+)-/);

    if (!match) {
        skipped.push({ name, reason: "sem id do exame no nome" });
        continue;
    }

    const examId = Number(match[1]);
    const absolutePath = path.join(DIR, name);
    const size = fs.statSync(absolutePath).size;

    const [documents] = await db.query(
        `SELECT id, file_path, file_size
         FROM exam_documents
         WHERE exam_id = ? AND document_type = 'exam'
         ORDER BY id DESC
         LIMIT 1`,
        [examId]
    );

    if (!documents.length) {
        skipped.push({ name, reason: "exame sem documento" });
        continue;
    }

    const document = documents[0];
    const relativePath = path
        .relative(BACKEND, absolutePath)
        .split(path.sep)
        .join("/");

    if (document.file_path === relativePath) {
        skipped.push({ name, reason: "já aplicado" });
        continue;
    }

    if (!backup[document.id]) {
        backup[document.id] = {
            exam_id: examId,
            file_path: document.file_path,
            file_size: document.file_size
        };
    }

    applied.push({
        name,
        examId,
        documentId: document.id,
        from: document.file_path,
        to: relativePath,
        size
    });
}

console.log(`PDF com camada OCR: ${files.length}`);
console.log(`A apontar: ${applied.length}`);
console.log(`Ignorados: ${skipped.length}`);

for (const item of skipped.slice(0, 10)) {
    console.log(`  - ${item.name}: ${item.reason}`);
}

if (!APPLY) {
    console.log("\n(simulação — use --apply para gravar)");
    await db.end();
    process.exit(0);
}

for (const item of applied) {
    await db.query(
        "UPDATE exam_documents SET file_path = ?, file_size = ?, updated_at = NOW() WHERE id = ?",
        [item.to, item.size, item.documentId]
    );
}

fs.writeFileSync(BACKUP, JSON.stringify(backup, null, 2));

console.log(`\n${applied.length} documentos actualizados.`);
console.log(`Backup dos caminhos antigos: ${BACKUP}`);

await db.end();
