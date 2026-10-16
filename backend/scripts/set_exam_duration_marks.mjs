// =====================================================
// PREENCHER DURAÇÃO E COTAÇÃO DOS EXAMES
//
// Os exames importados ficaram com `duration_minutes` e
// `total_marks` a NULL, por isso o aluno vê
// "Duração: —" e "Cotação: 0" no cartão do exame.
//
// Duração  : lida da capa do PDF do enunciado
//            ("Duração: 120 minutos"). Se a capa não
//            devolver o valor, mantém o que já estiver
//            na BD e avisa.
// Cotação  : 1 ponto por questão (mesma convenção do
//            exame 5, que já tinha valores e cujo
//            exam_questions.marks é 1 por questão).
//            Só preenche quando total_marks está NULL/0.
//
// Uso:  node scripts/set_exam_duration_marks.mjs
//       node scripts/set_exam_duration_marks.mjs --dry
// =====================================

import "dotenv/config";
import fs from "node:fs";
import pdfParse from "pdf-parse/lib/pdf-parse.js";

import {
    sequelize,
    Exam,
    ExamDocument
} from "../src/models/index.js";

const DRY = process.argv.includes("--dry");

/**
 * Lê a capa do enunciado e devolve a duração em
 * minutos. tolerante a mojibake ("Dura??o", "Durrqeo").
 */
function readDuration(text) {

    const header =
        (text || "").slice(0, 4000);

    const match =
        header.match(
            /dura[^0-9]{0,40}?(\d{2,3})\s*minuto/i
        );

    return match
        ? Number(match[1])
        : null;
}

const exams = await Exam.findAll({
    order: [["id", "ASC"]]
});

const rows = [];
let changed = 0;
let failed = 0;

for (const exam of exams) {

    const document =
        await ExamDocument.findOne({
            where: {
                exam_id: exam.id,
                document_type: "exam"
            },
            order: [["id", "DESC"]]
        });

    let duration =
        exam.duration_minutes;
    let source =
        "BD";

    if (document) {

        try {

            const buffer =
                fs.existsSync(
                    document.file_path
                )
                    ? fs.readFileSync(
                        document.file_path
                    )
                    : null;

            if (buffer) {

                const { text } =
                    await pdfParse(buffer);

                const fromCover =
                    readDuration(text);

                if (fromCover) {
                    duration = fromCover;
                    source = "capa";
                } else {
                    source = "capa ausente";
                }
            }

        } catch (error) {
            source = `erro: ${error.message}`;
        }

    }

    // ---- cotação: 1 ponto por questão ----
    const questions =
        Number(
            exam.total_questions
        ) || 0;

    const marks =
        (!exam.total_marks ||
            Number(exam.total_marks) <= 0)
            && questions > 0
            ? questions
            : Number(exam.total_marks);

    const nextDuration =
        duration === null ||
        duration === undefined
            ? exam.duration_minutes
            : duration;

    const nextMarks =
        marks === null || isNaN(marks)
            ? exam.total_marks
            : marks;

    // comparação numérica: total_marks vem como DECIMAL
    // ("55.00"), por isso 55.00 === 55 não muda nada.
    const asNumber = value =>
        value === null ||
        value === undefined ||
        value === ""
            ? null
            : Number(value);

    const willChange =
        asNumber(exam.duration_minutes) !==
            asNumber(nextDuration) ||
        asNumber(exam.total_marks) !==
            asNumber(nextMarks);

    rows.push({
        id: exam.id,
        titulo: exam.title,
        "antes (min)": exam.duration_minutes,
        "min": nextDuration,
        origem: source,
        "cotação": nextMarks,
        questões: questions,
        mudou: willChange ? "sim" : "não"
    });

    if (willChange && !DRY) {

        try {

            await exam.update({
                duration_minutes:
                    nextDuration,
                total_marks:
                    nextMarks
            });

            changed++;

        } catch (error) {
            console.error(
                `  exame ${exam.id}: ${error.message}`
            );
            failed++;
        }

    } else if (willChange) {
        changed++;
    }

}

console.table(rows);

console.log(
    DRY
        ? `\n[DRY] ${changed} exames seriam actualizados`
        : `\n${changed} exames actualizados, ${failed} com erro`
);

await sequelize.close();

process.exit(failed ? 1 : 0);
