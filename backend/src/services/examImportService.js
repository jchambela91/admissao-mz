// =====================================================
// IMPORTAÇÃO DE UM EXAME COM GABARITO (PAINEL)
//
// Recebe dois PDFs:
//   - enunciado  -> extrai as questões
//   - gabarito   -> lê as respostas e marca a alternativa
//                   correcta em cada questão
//
// Depois aplica o gabarito, aprova as questões que
// ficaram com resposta, grava os totais e publica.
//
// Nunca inventa respostas: questões sem gabarito ficam
// pendentes e são reportadas (o exame fica em revisão).
// =====================================================

import {
    Exam,
    ExamExtractionJob,
    ExamQuestion
} from "../models/index.js";

import ExamDocumentService from "./examDocumentService.js";
import ExamExtractionService from "./examExtractionService.js";
import ExamService from "./examService.js";
import { autoApproveExam } from "./bulkUploadService.js";

const WAIT_TIMEOUT_MS = 180000;
const WAIT_INTERVAL_MS = 1200;


const waitForJob = async (jobId) => {

    const startedAt = Date.now();

    while (Date.now() - startedAt < WAIT_TIMEOUT_MS) {

        const job = await ExamExtractionJob.findByPk(jobId);

        if (!job) {
            throw new Error("Processo de extração não encontrado");
        }

        if (job.status === "completed") {
            return job;
        }

        if (job.status === "failed") {
            throw new Error(
                job.error_message ||
                "Não foi possível extrair as questões do PDF do enunciado"
            );
        }

        await new Promise(
            (resolve) => setTimeout(resolve, WAIT_INTERVAL_MS)
        );

    }

    throw new Error(
        "A extração demorou demasiado tempo. Consulte a página de revisão do exame."
    );

};


class ExamImportService {

    async importWithAnswers(examId, examFile, answerFile) {

        if (!examFile && !answerFile) {
            throw new Error(
                "Selecione o PDF do enunciado e/ou o PDF do gabarito."
            );
        }


        const exam = await Exam.findByPk(examId);

        if (!exam) {
            throw new Error("Exame não encontrado");
        }


        const report = {
            exam_id: exam.id,
            enunciado: null,
            gabarito: null,
            extraidas: 0,
            respostas: 0,
            aprovadas: 0,
            sem_gabarito: 0,
            total_questoes: 0,
            publicado: false,
            status: exam.status,
            avisos: []
        };


        // ==============================================
        // 1) GABARITO PRIMEIRO
        // Assim a extracção do enunciado já encontra as
        // respostas guardadas e marca-as de imediato.
        // ==============================================

        if (answerFile) {

            const document = await ExamDocumentService.upload(
                examId,
                answerFile,
                "answer_key"
            );

            report.gabarito = document.original_name;

            if (!document.parsed_answers) {
                report.avisos.push(
                    "O gabarito foi guardado, mas não foram encontradas respostas legíveis no PDF."
                );
            }

        }


        // ==============================================
        // 2) ENUNCIADO -> EXTRAÇÃO
        // ==============================================

        if (examFile) {

            const document = await ExamDocumentService.upload(
                examId,
                examFile,
                "exam"
            );

            report.enunciado = document.original_name;

            const job = await ExamExtractionService.start(
                examId,
                document.id
            );

            const finished = await waitForJob(job.id);

            report.extraidas = Number(finished.total_questions) || 0;

        }


        // ==============================================
        // 3) APLICAR GABARITO ÀS QUESTÕES EXTRAÍDAS
        // (também corrige um exame que já tinha questões)
        // ==============================================

        report.respostas =
            await ExamExtractionService.applyAnswerKeyToExam(examId);


        // ==============================================
        // 4) APROVAR O QUE TEM RESPOSTA
        // ==============================================

        const approved = await autoApproveExam(exam);

        report.aprovadas = approved.approved;
        report.sem_gabarito = approved.noAnswer;


        // ==============================================
        // 5) PUBLICAR (recalcula totais a partir das
        // questões reais; recusa exame sem gabarito)
        // ==============================================

        try {

            const published = await ExamService.publish(examId);

            report.publicado = true;
            report.status = published.status;

        } catch (error) {

            const current = await Exam.findByPk(examId);

            report.status = current?.status || exam.status;

            // Não deixar o exame preso em "processing":
            // fica em revisão para o admin ver o que falta.
            if (
                current &&
                report.status === "processing"
            ) {

                await current.update({
                    status: "review"
                });

                report.status = "review";

            }

            report.avisos.push(error.message);

        }


        report.total_questoes = await ExamQuestion.count({
            where: { exam_id: examId }
        });


        return report;

    }

}


export default new ExamImportService();
