// =====================================================
// TOTais DOS EXAMES — reparação + re-extração de falhas
//
// Problema que isto resolve:
//   O total_questions gravado num exame vinha do que o job
//   de extracção detectou (ex.: 40) ou de um valor antigo,
//   mas só as questões aprovadas entram em exam_questions
//   (ex.: 34). O cabeçalho mostrava 40 e o aluno via 34.
//
// O que o script faz:
//   1. Sincroniza total_questions/total_marks com as questões
//      realmente existentes.
//   2. Lista os exames em que a extracção detectou mais
//      questões do que as aprovadas (folgas), com o motivo:
//      pendentes sem gabarito, ou questões que o parser
//      antigo não conseguiu ler.
//   3. Com --refill, volta a ler o PDF do enunciado e cria
//      as questões que faltam; aprova as que têm resposta no
//      caderno anexado. Nunca inventa respostas.
//
// Uso:
//   node scripts/sync_exam_totals.mjs
//   node scripts/sync_exam_totals.mjs --apply
//   node scripts/sync_exam_totals.mjs --apply --refill --exam=549
// =====================================================

import "dotenv/config";
import { Op } from "sequelize";

import {
    Exam,
    ExamDocument,
    ExamExtractionJob,
    ExamQuestion,
    ExtractedQuestion,
    ExtractedQuestionOption,
    Subject,
    Topic,
    sequelize
} from "../src/models/index.js";

import PdfExtractionService from "../src/services/pdfExtractionService.js";
import ExtractedQuestionService from "../src/services/extractedQuestionService.js";
import ExamService from "../src/services/examService.js";

const APPLY = process.argv.includes("--apply");
const REFILL = process.argv.includes("--refill");

const examArg = process.argv.find((arg) => arg.startsWith("--exam="));
const ONLY = examArg
    ? examArg
        .split("=")[1]
        .split(",")
        .map(Number)
        .filter(Boolean)
    : null;

const normalize = (text) =>
    text.replace(
        /(^|[\s|])([A-E])\s*[:.]\s*/g,
        (match, prefix, letter) => `${prefix}${letter}. `
    );

const collectAnswers = async (examId) => {
    const docs = await ExamDocument.findAll({
        where: { exam_id: examId, document_type: "answer_key" }
    });

    const answers = {};

    for (const doc of docs) {
        if (!doc.parsed_answers) continue;

        try {
            Object.assign(answers, JSON.parse(doc.parsed_answers));
        } catch {
            // gabarito ilegível: ignora
        }
    }

    return answers;
};

const ensureTopic = async (exam) => {
    const subject = await Subject.findByPk(exam.subject_id);
    const name = `${subject?.name || "Disciplina"} ${exam.year}`;

    const [topic] = await Topic.findOrCreate({
        where: { subject_id: exam.subject_id, slug: `auto-${exam.id}-${exam.year}` },
        defaults: {
            subject_id: exam.subject_id,
            name,
            slug: `auto-${exam.id}-${exam.year}`,
            status: true
        }
    });

    return topic;
};

const refillExam = async (exam) => {
    const document = await ExamDocument.findOne({
        where: { exam_id: exam.id, document_type: "exam" },
        order: [["id", "DESC"]]
    });

    if (!document) {
        return { error: "sem PDF do enunciado" };
    }

    const { text } = await PdfExtractionService.readPdf(document.file_path);
    const detected = PdfExtractionService.extractQuestions(normalize(text));

    // A questão extraída pertence sempre a um job de extracção.
    const job =
        (await ExamExtractionJob.findOne({
            where: { exam_document_id: document.id },
            order: [["id", "DESC"]]
        })) ||
        (await ExamExtractionJob.create({
            exam_document_id: document.id,
            status: "completed",
            processed_pages: document.pages || 0,
            total_questions: detected.length,
            started_at: new Date(),
            completed_at: new Date()
        }));

    const existing = await ExtractedQuestion.findAll({
        where: { exam_id: exam.id },
        attributes: ["question_number", "topic_id"]
    });

    const known = new Set(
        existing.map((item) => Number(item.question_number))
    );

    const answers = await collectAnswers(exam.id);

    let topicId =
        existing.find((item) => item.topic_id)?.topic_id || null;

    const created = [];
    const approved = [];

    for (const question of detected) {
        if (known.has(question.question_number)) continue;
        if (question.options.length < 2) continue;

        const letter = answers[question.question_number] || null;
        const hasLetter = Boolean(
            letter &&
            question.options.some(
                (option) =>
                    String(option.option_letter).toUpperCase() === letter
            )
        );

        created.push(question.question_number);

        if (!APPLY) continue;

        if (!topicId) {
            const topic = await ensureTopic(exam);
            topicId = topic.id;
        }

        const extracted = await ExtractedQuestion.create({
            extraction_job_id: job.id,
            exam_id: exam.id,
            topic_id: topicId,
            question_number: question.question_number,
            statement: question.statement,
            status: "pending"
        });

        await ExtractedQuestionOption.bulkCreate(
            question.options.map((option) => ({
                extracted_question_id: extracted.id,
                option_letter: option.option_letter,
                option_text: option.option_text,
                is_correct:
                    hasLetter &&
                    String(option.option_letter).toUpperCase() === letter
            }))
        );

        if (hasLetter) {
            await ExtractedQuestionService.approve(extracted.id);
            approved.push(question.question_number);
        }
    }

    return { created, approved };
};

const run = async () => {
    const where = { exam_type: "admission" };

    if (ONLY) where.id = { [Op.in]: ONLY };

    const exams = await Exam.findAll({ where, order: [["id", "ASC"]] });

    const fixed = [];
    const gaps = [];

    for (const exam of exams) {
        let refill = null;

        if (REFILL) {
            refill = await refillExam(exam);
        }

        const count = await ExamQuestion.count({
            where: { exam_id: exam.id }
        });

        const marks =
            Number(
                await ExamQuestion.sum("marks", {
                    where: { exam_id: exam.id }
                })
            ) || count;

        const pending = await ExtractedQuestion.count({
            where: { exam_id: exam.id, status: "pending" }
        });

        if (
            Number(exam.total_questions) !== count ||
            Number(exam.total_marks) !== marks
        ) {
            fixed.push({
                id: exam.id,
                antes: `${exam.total_questions}q/${exam.total_marks}m`,
                agora: `${count}q/${marks}m`
            });

            if (APPLY) {
                await exam.update({
                    total_questions: count,
                    total_marks: count ? marks : exam.total_marks
                });
            }
        }

        if (pending > 0 || (refill && refill.created?.length)) {
            gaps.push({
                id: exam.id,
                questoes: count,
                pendentes: pending,
                recuperadas: refill?.created || [],
                aprovadas: refill?.approved || []
            });
        }

        if (APPLY && refill && refill.approved?.length && exam.status === "published") {
            try {
                await ExamService.publish(exam.id);
            } catch (error) {
                gaps.push({ id: exam.id, erro_publicacao: error.message });
            }
        }
    }

    console.log(JSON.stringify({
        modo: APPLY ? "GRAVADO" : "SIMULAÇÃO",
        exames: exams.length,
        totais_corrigidos: fixed.length,
        com_folga: gaps.length
    }, null, 2));

    if (fixed.length) {
        console.log("\nTotais corrigidos:");
        console.log(
            fixed.slice(0, 20)
                .map((row) => `#${row.id}: ${row.antes} -> ${row.agora}`)
                .join("\n")
        );
    }

    if (REFILL && gaps.length) {
        console.log("\nFolgas / re-extração:");
        console.log(JSON.stringify(gaps.slice(0, 15), null, 2));
    }

    if (APPLY) {
        const publishedWithoutQuestions = (
            await sequelize.query(
                `SELECT e.id FROM exams e
                 LEFT JOIN exam_questions eq ON eq.exam_id = e.id
                 WHERE e.status = 'published'
                 GROUP BY e.id HAVING COUNT(eq.id) = 0`,
                { type: sequelize.QueryTypes.SELECT }
            )
        ).map((row) => row.id);

        for (const id of publishedWithoutQuestions) {
            await Exam.update({ status: "review" }, { where: { id } });
        }

        if (publishedWithoutQuestions.length) {
            console.log(
                `\nDevolvidos a revisão (sem questões): ${publishedWithoutQuestions.join(", ")}`
            );
        }
    }

    process.exit(0);
};

run().catch((error) => {
    console.error("FALHOU:", error);
    process.exit(1);
});
