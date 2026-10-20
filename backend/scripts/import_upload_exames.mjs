// =====================================================
// IMPORTAÇÃO EM LOTE — 10 EXAMES (UPLOAD_EXAMES)
//
// Lê os PDFs de D:\Admissao MZ\2021\UPLOAD_EXAMES,
// cria o exame, copia o PDF para src/uploads/exams,
// regista o documento e corre a extração de questões
// IN-PROCESS (usa o parser corrigido, sem servidor).
//
// Os PDFs digitalizados de 2017 são primeiro processados
// por scripts/reocr_pdfs.py para UPLOAD_EXAMES\reocr;
// aqui é usada a versão reocr quando existir.
//
// Idempotente: exame/documento já existentes são
// reaproveitados; a extração só corre se não houver
// questões (ou se passar --force).
//
// Uso:  node scripts/import_upload_exames.mjs [--force]
// =====================================

import "dotenv/config";
import fs from "fs";
import path from "path";
import {
    sequelize,
    Exam,
    ExamDocument,
    ExamExtractionJob,
    ExtractedQuestion
} from "../src/models/index.js";
import ExamExtractionService
    from "../src/services/examExtractionService.js";

const DIR = String.raw`D:\Admissao MZ\2021\UPLOAD_EXAMES`;
const UPDIR = path.resolve("src/uploads/exams");

const FORCE = process.argv.includes("--force");

// Disciplinas gerais (é assim que o aluno pesquisa):
// Matemática=1, Física=2, Biologia=33, Química=34
//
// [ficheiro, subject_id, título, year, subpasta OCR]
// Os PDFs digitalizados de 2017 são lidos da subpasta
// com a melhor configuração de OCR testada (o PSM
// ideal varia de folha para folha).
const EXAMS = [
    ["Biologia_2017.pdf", 33, "Exame de Admissão UEM — Biologia 2017", 2017, "reocr_p11"],
    ["Biologia_2018.pdf", 33, "Exame de Admissão UEM — Biologia 2018", 2018, null],
    ["Biologia_2020.pdf", 33, "Exame de Admissão UEM — Biologia 2020", 2020, null],
    ["Fisica_2017.pdf", 2, "Exame de Admissão UEM — Física 2017", 2017, "reocr"],
    ["Fisica_2018.pdf", 2, "Exame de Admissão UEM — Física 2018", 2018, null],
    ["matematica_2017.pdf", 1, "Exame de Admissão UEM — Matemática 2017", 2017, "reocr_p4"],
    ["Matematica_2018.pdf", 1, "Exame de Admissão UEM — Matemática 2018", 2018, null],
    ["Matematica_2020_A.pdf", 1, "Exame de Admissão UEM — Matemática I 2020", 2020, null],
    ["quimica_2017.pdf", 34, "Exame de Admissão UEM — Química 2017", 2017, "reocr_p4"],
    ["Quimica_2020.pdf", 34, "Exame de Admissão UEM — Química 2020", 2020, null]
];

if (!fs.existsSync(UPDIR)) {
    fs.mkdirSync(UPDIR, { recursive: true });
}

const results = [];

for (const [file, subjectId, title, year, sub] of EXAMS) {

    console.log(`\n=== ${title}`);

    // A versão reocr (texto invisível por cima da
    // imagem) tem prioridade: os PDFs digitalizados
    // originais não têm camada de texto.
    const srcPath = sub
        ? path.join(DIR, sub, file)
        : path.join(DIR, file);

    if (!fs.existsSync(srcPath)) {
        console.log("  FICHEIRO EM FALTA:", srcPath);
        results.push({ title, error: "ficheiro em falta" });
        continue;
    }

    try {

        // ------------------------------------------
        // 1. CRIAR EXAME (ou reaproveitar)
        // ------------------------------------------
        let [exam, created] = await Exam.findOrCreate({
            where: { title },
            defaults: {
                university_id: 1,
                subject_id: subjectId,
                title,
                year,
                exam_type: "admission",
                total_questions: 0,
                status: "draft"
            }
        });

        console.log(
            `  exame id ${exam.id}` +
            (created ? " (novo)" : " (já existia)")
        );

        // ------------------------------------------
        // 2. DOCUMENTO DE ENUNCIADO
        // ------------------------------------------
        let document = await ExamDocument.findOne({
            where: { exam_id: exam.id, document_type: "exam" },
            order: [["id", "DESC"]]
        });

        if (!document) {

            const stamp = Date.now();
            const slug = file
                .toLowerCase()
                .replace(/\.pdf$/, "")
                .replace(/[^a-z0-9]+/g, "-");
            const fileName = `${stamp}-${slug}.pdf`;
            const destPath = path.join(UPDIR, fileName);

            fs.copyFileSync(srcPath, destPath);

            document = await ExamDocument.create({
                exam_id: exam.id,
                file_name: fileName,
                original_name: file,
                file_path: destPath,
                file_type: "application/pdf",
                file_size: fs.statSync(destPath).size,
                document_type: "exam",
                status: "uploaded"
            });

            console.log(`  documento id ${document.id} (copiado)`);
        } else {
            console.log(`  documento já existe: ${document.id}`);
        }

        // ------------------------------------------
        // 3. EXTRAÇÃO (só se não houver questões)
        // ------------------------------------------
        const existing = await ExtractedQuestion.count({
            where: { exam_id: exam.id }
        });

        if (existing > 0 && !FORCE) {
            console.log(`  já tem ${existing} questões — saltada`);
            results.push({ title, examId: exam.id, questions: existing });
            continue;
        }

        const running = await ExamExtractionJob.findOne({
            where: {
                exam_document_id: document.id,
                status: ["pending", "processing"]
            }
        });

        if (running) {
            await running.update({
                status: "failed",
                error_message: "re-extração local: job antigo"
            });
        }

        const job = await ExamExtractionJob.create({
            exam_document_id: document.id,
            status: "processing",
            processed_pages: 0,
            total_questions: 0,
            started_at: new Date()
        });

        const total = await ExamExtractionService.runExtraction(
            job, exam, document
        );

        await job.update({
            status: "completed",
            total_questions: total,
            completed_at: new Date()
        });

        await exam.update({
            status: "processing",
            total_questions: total
        });

        console.log(`  OK: ${total} questões`);
        results.push({ title, examId: exam.id, questions: total });

    } catch (error) {
        console.log(`  ERRO: ${error.message}`);
        results.push({ title, error: error.message });
    }

}

// =====================================
// RESUMO
// =====================================

console.log("\n========== RESUMO ==========");

let failed = 0;

for (const r of results) {
    if (r.error) {
        failed++;
        console.log(`  FALHOU ${r.title}: ${r.error}`);
    } else {
        console.log(
            `  OK ${r.title}: exam ${r.examId}, ` +
            `${r.questions} questões`
        );
    }
}

console.log(
    failed
        ? `\n${failed} falha(s).`
        : "\nTodos importados com sucesso."
);

await sequelize.close();
process.exit(failed ? 1 : 0);
