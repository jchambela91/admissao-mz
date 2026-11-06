// =====================================================
// SIMULADOS AdmissaoMZ DE FÍSICA (UEM)
//
// Os 13 simulados foram montados a partir de questões
// de exames UEM (o anexo de cada PDF indica o ano e o
// número original de cada questão). A extração
// automática do PDF não serve — o texto mantém a
// numeração de origem e as páginas repetem-se.
//
// Este script reconstrói cada simulado a partir das
// questões UEM já na base:
//   1. lê o anexo "Nova n.º | Ano | Original" do PDF;
//   2. localiza a questão UEM de origem pelo enunciado
//      (comparação de texto, o enunciado é copiado);
//   3. copia enunciado, tópico e alternativas com a
//      resposta correcta;
//   4. liga as 40 questões ao simulado.
//
// Uso:
//   node scripts/load_simulados.mjs           (dry-run)
//   node scripts/load_simulados.mjs --apply
// =====================================

import "dotenv/config";
import fs from "fs";
import path from "path";

import {
    sequelize,
    Exam,
    ExamDocument,
    ExtractedQuestion,
    ExtractedQuestionOption,
    Question,
    QuestionOption,
    ExamQuestion
} from "../src/models/index.js";

import PdfExtractionService from "../src/services/pdfExtractionService.js";

const APPLY = process.argv.includes("--apply");
const ROOT = String.raw`D:\Admissao MZ\Exames Uploads 29-10-2026\FISICA\SIMULACAO`;

const normalize = (value) => String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");

// -----------------------------------------------------
// FONTES (questões UEM de Física)
// -----------------------------------------------------

const [sources] = await sequelize.query(`
SELECT x.exam_id, x.question_number, e.year, e.title,
       q.id AS question_id, q.topic_id, q.statement, q.difficulty, q.explanation
FROM exam_questions x
JOIN questions q ON q.id = x.question_id
JOIN exams e ON e.id = x.exam_id
WHERE e.university_id = 1
  AND e.subject_id IN (2, 11, 47)
  AND e.exam_type = 'admission'
  AND q.statement IS NOT NULL`);

const sourceOptions = new Map();
const [options] = await sequelize.query(`
SELECT question_id, option_letter, option_text, is_correct
FROM question_options
WHERE question_id IN (SELECT question_id FROM exam_questions x
  JOIN exams e ON e.id = x.exam_id
  WHERE e.university_id = 1 AND e.subject_id IN (2, 11, 47))
ORDER BY question_id, option_letter`);

for (const option of options) {
    if (!sourceOptions.has(option.question_id)) sourceOptions.set(option.question_id, []);
    sourceOptions.get(option.question_id).push(option);
}

for (const source of sources) {
    source.key = normalize(source.statement).slice(0, 70);
    source.options = sourceOptions.get(source.question_id) || [];
    source.hasKey = source.options.filter((option) => Number(option.is_correct) === 1).length === 1;
}

// -----------------------------------------------------
// SIMULADOS
// -----------------------------------------------------

const mocks = await Exam.findAll({
    where: { exam_type: "mock", university_id: 1 },
    order: [["id", "ASC"]]
});

console.log(`simulados: ${mocks.length} | questões UEM fonte: ${sources.length}`);

const summary = [];

for (const exam of mocks) {
    const number = Number((exam.title.match(/(\d{2})\s*$/) || [])[1] || 0);
    const file = path.join(ROOT, `AdmissaoMZ_Fisica_Simulado_${String(number).padStart(2, "0")}.pdf`);

    let pdfPath = file;
    if (!fs.existsSync(pdfPath)) {
        const document = await ExamDocument.findOne({
            where: { exam_id: exam.id, document_type: "exam" },
            order: [["id", "DESC"]]
        });
        if (document) pdfPath = path.resolve(document.file_path);
    }

    if (!fs.existsSync(pdfPath)) {
        console.log(`#${exam.id} ${exam.title}: PDF não encontrado`);
        summary.push({ id: exam.id, status: "sem-pdf" });
        continue;
    }

    const { text } = await PdfExtractionService.readPdf(pdfPath);
    const simText = normalize(text);

    const rows = [];
    for (const raw of text.split("\n")) {
        const line = raw.trim();
        if (!/^\d{9,11}$/.test(line)) continue;
        const n = Number(line.slice(0, 2));
        const year = Number(line.slice(2, 6));
        const middle = line.slice(6, -1);
        const optionCount = Number(line.slice(-1));
        if (n < 1 || n > 60) continue;
        const originalLength = middle.length >= 3 ? 2 : 1;
        rows.push({
            n,
            year,
            original: Number(middle.slice(0, originalLength)),
            optionCount
        });
    }

    rows.sort((a, b) => a.n - b.n);

    const used = new Set();
    const picks = [];

    for (const row of rows) {
        // 1º: mesmo ano e número original, enunciado presente no PDF
        let best = null;

        const ordered = [
            ...sources.filter((source) => source.year === row.year && Number(source.question_number) === row.original),
            ...sources.filter((source) => source.year === row.year && Number(source.question_number) !== row.original),
            ...sources.filter((source) => source.year !== row.year)
        ];

        // o anexo diz quantas alternativas a questão tem:
        // prefere uma origem com o mesmo número de opções.
        const matches = (source) => source.hasKey
            && source.key.length >= 30
            && simText.includes(source.key)
            && !used.has(source.question_id);

        best = ordered.find(
            (source) => matches(source) && source.options.length === row.optionCount
        ) || ordered.find(matches) || null;

        if (!best) {
            console.log(`  Q${row.n}: sem correspondência (${row.year}/${row.original})`);
            continue;
        }

        used.add(best.question_id);
        const exact = best.year === row.year
            && Number(best.question_number) === row.original;
        picks.push({ number: row.n, source: best, exact });
    }

    const fallbacks = picks.filter((pick) => !pick.exact);
    console.log(
        `#${exam.id} ${exam.title}: ${picks.length}/${rows.length} questões ligadas` +
        (fallbacks.length ? ` (${fallbacks.length} por enunciado: ${fallbacks.map((p) => "Q" + p.number).join(",")})` : "")
    );

    summary.push({
        id: exam.id,
        title: exam.title,
        rows: rows.length,
        picks: picks.length,
        status: picks.length === rows.length ? "ok" : "incompleto"
    });

    if (!APPLY) continue;

    // limpa o que a extração automática deixou
    await sequelize.query(
        `DELETE o FROM extracted_question_options o
         JOIN extracted_questions q ON q.id = o.extracted_question_id
         WHERE q.exam_id = ?`, { replacements: [exam.id] }
    );
    await ExtractedQuestion.destroy({ where: { exam_id: exam.id } });

    await sequelize.query(
        `DELETE j FROM exam_extraction_jobs j
         JOIN exam_documents d ON d.id = j.exam_document_id
         WHERE d.exam_id = ?`, { replacements: [exam.id] }
    );

    if (picks.length === 0) continue;

    // reconstrói as questões do simulado
    const existing = await ExamQuestion.findAll({ where: { exam_id: exam.id } });
    if (existing.length) {
        console.log(`  já tem ${existing.length} questões — não duplicado`);
        continue;
    }

    for (const pick of picks) {
        const question = await Question.create({
            topic_id: pick.source.topic_id,
            statement: pick.source.statement,
            type: "multiple_choice",
            difficulty: pick.source.difficulty || "medium",
            explanation: pick.source.explanation || null,
            marks: 1,
            status: 1
        });

        for (const option of pick.source.options) {
            await QuestionOption.create({
                question_id: question.id,
                option_letter: option.option_letter,
                option_text: option.option_text,
                is_correct: Number(option.is_correct) === 1 ? 1 : 0
            });
        }

        await ExamQuestion.create({
            exam_id: exam.id,
            question_id: question.id,
            question_number: pick.number,
            marks: 1
        });
    }

    await exam.update({
        total_questions: picks.length,
        total_marks: picks.length,
        duration_minutes: 90,
        status: "review"
    });
}

if (APPLY) {
    fs.writeFileSync(".scratch/simulados-load.json", JSON.stringify(summary, null, 1));
    console.log(`\ncarregados: ${summary.filter((item) => item.status === "ok").length}/${summary.length}`);
} else {
    console.log("\nMODO: dry-run (use --apply)");
}

await sequelize.close();
