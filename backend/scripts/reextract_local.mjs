// =====================================================
// RE-EXTRAÇÃO LOCAL — EXAMES 2019/2020
//
// O servidor da porta 3000 correu `npm start` (sem
// hot-reload), por isso a extração via API continuou a
// usar o parser antigo (perdia B e D em "A. B. C. D.
// E."). Aqui corremos o serviço de extração IN-PROCESS,
// que carrega o pdfExtractionService já corrigido.
//
// Uso:  node scripts/reextract_local.mjs
// =====================================

import "dotenv/config";
import { sequelize, Exam, ExamDocument, ExamExtractionJob }
    from "../src/models/index.js";
import ExamExtractionService
    from "../src/services/examExtractionService.js";

const EXAMS = [16, 17, 18, 19, 20];

let failed = 0;

for (const examId of EXAMS) {

    console.log(`\n=== exam ${examId}`);

    const exam = await Exam.findByPk(examId);

    if (!exam) {
        console.log("  exame não encontrado");
        failed++;
        continue;
    }

    const document = await ExamDocument.findOne({
        where: { exam_id: examId, document_type: "exam" },
        order: [["id", "DESC"]]
    });

    if (!document) {
        console.log("  sem documento de enunciado");
        failed++;
        continue;
    }

    try {

        // Job novo (mesmo caminho do start(), mas
        // aguardado — evitamos dependência do poll).
        const running =
            await ExamExtractionJob.findOne({
                where: {
                    exam_document_id: document.id,
                    status: ["pending", "processing"]
                }
            });

        if (running) {
            await running.update({
                status: "failed",
                error_message: "re-extracção local: job antigo"
            });
        }

        const job = await ExamExtractionJob.create({
            exam_document_id: document.id,
            status: "processing",
            processed_pages: 0,
            total_questions: 0,
            started_at: new Date()
        });

        const total =
            await ExamExtractionService
                .runExtraction(job, exam, document);

        await job.update({
            status: "completed",
            total_questions: total,
            completed_at: new Date()
        });

        await exam.update({ status: "processing" });

        console.log(`  OK: ${total} questões`);

    } catch (error) {
        console.log(`  ERRO: ${error.message}`);
        failed++;
    }
}

await sequelize.close();

console.log(
    failed
        ? `\n${failed} exames com falha`
        : "\nRe-extração local concluída (5/5)"
);

process.exit(failed ? 1 : 0);
