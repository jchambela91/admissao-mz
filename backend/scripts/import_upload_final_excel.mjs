// =====================================================
// IMPORTAÇÃO FINAL — EXAMES_COMPLETO 1/2/3.xlsx
//
// Carrega os três ficheiros da pasta
// "D:\Projectos\ADMISSAO-MZ UPLOAD FINAL\excel-questoes-e-respostas"
// para exams / questions / question_options / exam_questions
// e publica os exames que ficam completos.
//
// Uso:
//   node scripts/import_upload_final_excel.mjs           (dry-run)
//   node scripts/import_upload_final_excel.mjs --apply
// =====================================================

import "dotenv/config";
import path from "path";
import fs from "fs";

import ExamExcelImportService
    from "../src/services/examExcelImportService.js";
import ExamService from "../src/services/examService.js";
import { sequelize } from "../src/models/index.js";

const DIR = "D:/Projectos/ADMISSAO-MZ UPLOAD FINAL/excel-questoes-e-respostas";
const FILES = [
    "EXAMES_COMPLETO 1.xlsx",
    "EXAMES_COMPLETO 2.xlsx",
    "EXAMES_COMPLETO 3.xlsx"
];

const APPLY = process.argv.includes("--apply");

const summary = [];

for (const file of FILES) {

    const fullPath = path.join(DIR, file);

    console.log(`\n===== ${file} =====`);

    if (!APPLY) {
        console.log("DRY — ficheiro encontrado:", fs.existsSync(fullPath));
        continue;
    }

    const started = Date.now();

    const report = await ExamExcelImportService.importFile(fullPath, {
        publish: false
    });

    console.log(
        `linhas ${report.total_linhas} | exames ${report.total_exames} | ` +
        `criados ${report.exames_criados} | atualizados ${report.exames_atualizados} | ` +
        `questões ${report.questoes_importadas} | ${((Date.now() - started) / 1000).toFixed(1)}s`
    );

    if (report.errors.length) {
        console.log(`avisos/erros: ${report.errors.length}`);
        console.log(report.errors.slice(0, 10));
    }

    summary.push({ file, report });

}

if (APPLY) {

    // -------------------------------------------------
    // PUBLICAÇÃO
    // -------------------------------------------------

    const [rows] = await sequelize.query(`
        SELECT e.id, e.title, e.status,
               (SELECT COUNT(*) FROM exam_questions x WHERE x.exam_id = e.id) AS q
        FROM exams e
        WHERE e.status IN ('draft', 'review', 'processing')
        ORDER BY e.id`);

    let published = 0;
    const failures = [];

    for (const exam of rows) {

        try {
            await ExamService.publish(exam.id);
            published += 1;
        } catch (error) {
            failures.push({ id: exam.id, title: exam.title, error: error.message });
        }

    }

    console.log(`\npublicados: ${published} | falhas: ${failures.length}`);

    if (failures.length) {
        console.log(failures.slice(0, 20));
    }

    fs.writeFileSync(
        ".scratch/import-upload-final.json",
        JSON.stringify({ summary, failures }, null, 1)
    );

}

await sequelize.close();
