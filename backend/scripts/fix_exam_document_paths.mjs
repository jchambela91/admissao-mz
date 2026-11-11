// ======================================================
// REPARAR CAMINHOS DOS DOCUMENTOS DE EXAME
//
// Alguns registos de exam_documents guardam o caminho do
// ficheiro tal como estava na máquina onde foi importado
// (ex.: D:\Admissao MZ\...). No servidor esse caminho não
// existe, o enunciado devolve 404 e o runner do aluno fica
// sem PDF (e sem as bolinhas para marcar as respostas).
//
// Este script:
//   1. resolve cada caminho gravado;
//   2. quando não existe, procura o mesmo ficheiro pelo
//      nome dentro de src/uploads (e subpastas);
//   3. com --apply, grava o caminho encontrado de forma
//      relativa ao backend.
//
// Uso (na raiz de backend/):
//   node scripts/fix_exam_document_paths.mjs           (só relatório)
//   node scripts/fix_exam_document_paths.mjs --apply   (grava)
// ======================================================
import "dotenv/config";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

import { sequelize } from "../src/models/index.js";

const APPLY = process.argv.includes("--apply");

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BACKEND_ROOT = path.resolve(__dirname, "..");

const UPLOAD_ROOTS = [
    path.join(BACKEND_ROOT, "src", "uploads"),
    path.join(BACKEND_ROOT, "uploads")
].filter((root) => fs.existsSync(root));

// Índice nome -> caminho absoluto, construído uma vez.
const buildUploadIndex = () => {
    const index = new Map();
    const queue = [...UPLOAD_ROOTS];

    while (queue.length) {
        const directory = queue.shift();

        let entries;

        try {
            entries = fs.readdirSync(directory, { withFileTypes: true });
        } catch (error) {
            continue;
        }

        for (const entry of entries) {
            const fullPath = path.join(directory, entry.name);

            if (entry.isDirectory()) {
                queue.push(fullPath);
                continue;
            }

            if (!index.has(entry.name)) {
                index.set(entry.name, fullPath);
            }
        }
    }

    return index;
};

const resolveAbsolute = (filePath) => {
    if (!filePath) return null;

    const absolutePath = path.isAbsolute(filePath)
        ? filePath
        : path.resolve(BACKEND_ROOT, filePath);

    return fs.existsSync(absolutePath) ? absolutePath : null;
};

const toRelative = (absolutePath) =>
    path
        .relative(BACKEND_ROOT, absolutePath)
        .split(path.sep)
        .join("/");

const main = async () => {
    const uploadIndex = buildUploadIndex();

    console.log(
        `pastas de upload: ${UPLOAD_ROOTS.length} | ficheiros indexados: ${uploadIndex.size}`
    );

    const [documents] = await sequelize.query(
        "SELECT id, exam_id, document_type, file_path FROM exam_documents ORDER BY id"
    );

    let ok = 0;
    let fixable = 0;
    let missing = 0;
    const missingSamples = [];

    for (const document of documents) {
        if (resolveAbsolute(document.file_path)) {
            ok++;
            continue;
        }

        const fileName = path.basename(document.file_path || "");
        const found = uploadIndex.get(fileName);

        if (!found) {
            missing++;
            if (missingSamples.length < 10) {
                missingSamples.push(
                    `  exame ${document.exam_id} (${document.document_type}): ${fileName}`
                );
            }
            continue;
        }

        fixable++;

        if (APPLY) {
            await sequelize.query(
                "UPDATE exam_documents SET file_path = ? WHERE id = ?",
                { replacements: [toRelative(found), document.id] }
            );
        }
    }

    console.log(`documentos: ${documents.length}`);
    console.log(`  caminho válido: ${ok}`);
    console.log(`  recuperáveis pelo nome: ${fixable}`);
    console.log(`  ficheiro em falta: ${missing}`);

    if (missingSamples.length) {
        console.log("exemplos em falta (copiar para src/uploads/exams/):");
        console.log(missingSamples.join("\n"));
    }

    console.log(
        APPLY
            ? "caminhos recuperáveis actualizados."
            : "modo relatório — use --apply para gravar os caminhos recuperáveis."
    );

    await sequelize.close();
};

main().catch(async (error) => {
    console.error("FALHOU:", error.message);
    await sequelize.close().catch(() => {});
    process.exitCode = 1;
});
