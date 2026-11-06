// =====================================================
// COBERTURA DAS BOLINHAS NO PDF
//
// Corre a detecção de alternativas do painel do aluno
// (frontend/src/utils/pdfAlternatives.js) sobre os PDFs
// reais da base e mede, por exame, quantas questões ficam
// com todas as alternativas posicionadas no PDF.
//
// Uso:
//   node scripts/bubble_coverage.mjs                 (todos)
//   node scripts/bubble_coverage.mjs --subject=Física
//   node scripts/bubble_coverage.mjs --only=606,453
//   node scripts/bubble_coverage.mjs --json=report.json
// =====================================================

import fs from "fs";
import path from "path";
import { fileURLToPath, pathToFileURL } from "url";
import { createRequire } from "module";

import mysql from "mysql2/promise";

import {
    detectAlternativeGroups,
    detectQuestionAnchors,
    buildDocumentTargets
} from "../../frontend/src/utils/pdfAlternatives.js";

const BACKEND = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

const require = createRequire(import.meta.url);

const pdfjsLib = await import(
    pathToFileURL(
        require.resolve("pdfjs-dist/legacy/build/pdf.mjs", {
            paths: [path.join(BACKEND, "..", "frontend")]
        })
    ).href
);

// Silencia os avisos de fontes padrão em falta (não afectam o texto).
const originalWarn = console.warn;
console.warn = () => { };

const args = process.argv.slice(2);

const arg = (name) => {
    const found = args.find((item) => item.startsWith(`--${name}=`));
    return found ? found.slice(name.length + 3) : null;
};

const ONLY = arg("only")
    ? arg("only").split(",").map(Number).filter(Boolean)
    : null;

const SUBJECT = arg("subject");
const JSON_OUT = arg("json");
const QUIET = args.includes("--quiet");

const db = await mysql.createConnection({
    host: process.env.DB_HOST || "localhost",
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME || "admissao-mz"
});

// =====================================================
// EXAMES + DOCUMENTO SERVIDO AO ALUNO
// (o mesmo critério de ExamDocumentService.findExamDocument)
// =====================================================

const [exams] = await db.query(
    `SELECT e.id, e.title, e.exam_type, e.year, s.name AS subject,
            d.file_path, d.document_type
     FROM exams e
     JOIN subjects s ON s.id = e.subject_id
     JOIN (
        SELECT exam_id, MAX(id) AS id
        FROM exam_documents
        WHERE document_type = 'exam'
        GROUP BY exam_id
     ) latest ON latest.exam_id = e.id
     JOIN exam_documents d ON d.id = latest.id
     ORDER BY e.id`
);

const selected = exams.filter((exam) => {
    if (ONLY && !ONLY.includes(exam.id)) return false;
    if (SUBJECT && exam.subject !== SUBJECT) return false;
    return true;
});

// =====================================================
// QUESTÕES E ALTERNATIVAS
// =====================================================

const [rows] = await db.query(
    `SELECT eq.exam_id, eq.question_number, q.id AS question_id,
            o.id AS option_id, o.option_letter
     FROM exam_questions eq
     JOIN questions q ON q.id = eq.question_id
     JOIN question_options o ON o.question_id = q.id
     ORDER BY eq.exam_id, eq.question_number, o.option_letter`
);

const byExam = new Map();

for (const row of rows) {
    if (!byExam.has(row.exam_id)) byExam.set(row.exam_id, new Map());

    const questions = byExam.get(row.exam_id);

    if (!questions.has(row.question_id)) {
        questions.set(row.question_id, {
            id: row.question_id,
            question_number: row.question_number,
            question: { options: [] }
        });
    }

    questions.get(row.question_id).question.options.push({
        id: row.option_id,
        option_letter: row.option_letter
    });
}

// =====================================================
// MEDIÇÃO
// =====================================================

const report = [];

for (const exam of selected) {
    const questions = [...(byExam.get(exam.id)?.values() || [])].sort(
        (a, b) => Number(a.question_number) - Number(b.question_number)
    );

    const absolutePath = path.isAbsolute(exam.file_path)
        ? exam.file_path
        : path.resolve(BACKEND, exam.file_path);

    const entry = {
        id: exam.id,
        title: exam.title,
        subject: exam.subject,
        type: exam.exam_type,
        questions: questions.length,
        complete: 0,
        missing: [],
        pages: 0,
        groups: 0,
        textPages: 0,
        error: null
    };

    if (!questions.length) {
        entry.error = "sem questões";
        report.push(entry);
        continue;
    }

    if (!fs.existsSync(absolutePath)) {
        entry.error = "PDF em falta";
        report.push(entry);
        continue;
    }

    try {
        const bytes = new Uint8Array(fs.readFileSync(absolutePath));
        const doc = await pdfjsLib.getDocument({ data: bytes }).promise;
        entry.pages = doc.numPages;

        const numbers = questions.map(
            (question) => Number(question.question_number)
        );

        const pages = [];
        let textPages = 0;

        for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber += 1) {
            const page = await doc.getPage(pageNumber);
            const viewport = page.getViewport({ scale: 1 });
            const textContent = await page.getTextContent();

            if (textContent.items.some((item) => String(item.str || "").trim())) {
                textPages += 1;
            }

            pages.push({
                pageNumber,
                pageWidth: viewport.width,
                scaleFactor: 1,
                groups: detectAlternativeGroups(
                    textContent.items,
                    viewport,
                    pdfjsLib.Util
                ),
                anchors: detectQuestionAnchors(
                    textContent.items,
                    viewport,
                    pdfjsLib.Util,
                    numbers
                )
            });
        }

        await doc.destroy();

        const placed = buildDocumentTargets({ pages, questions });
        const lettersByQuestion = new Map();

        for (const page of placed) {
            for (const target of page.targets) {
                if (!lettersByQuestion.has(target.question.id)) {
                    lettersByQuestion.set(target.question.id, new Set());
                }

                lettersByQuestion
                    .get(target.question.id)
                    .add(String(target.letter).trim().toUpperCase());
            }
        }

        entry.groups = pages.reduce(
            (total, page) => total + page.groups.length,
            0
        );
        entry.textPages = textPages;
        entry.complete = questions.filter((question) => {
            const letters = lettersByQuestion.get(question.id);
            if (!letters) return false;
            return question.question.options.every((option) =>
                letters.has(
                    String(option.option_letter || "").trim().toUpperCase()
                )
            ) && letters.size >= question.question.options.length;
        }).length;
        entry.partial = lettersByQuestion.size;
        entry.missing = questions
            .filter((question) => !lettersByQuestion.has(question.id))
            .map((question) => Number(question.question_number));
    } catch (error) {
        entry.error = error.message;
    }

    report.push(entry);
}

await db.end();

// =====================================================
// RELATÓRIO
// =====================================================

const totalQuestions = report.reduce((sum, item) => sum + item.questions, 0);
const totalComplete = report.reduce((sum, item) => sum + item.complete, 0);
const factor = item => item.questions
    ? item.complete / item.questions
    : 0;

const percent = value => `${(value * 100).toFixed(1)}%`;

if (!QUIET) {
    const byType = new Map();

    for (const item of report) {
        if (!byType.has(item.type)) {
            byType.set(item.type, { exams: 0, questions: 0, complete: 0, perfect: 0 });
        }

        const bucket = byType.get(item.type);
        bucket.exams += 1;
        bucket.questions += item.questions;
        bucket.complete += item.complete;
        if (item.questions && item.complete === item.questions) bucket.perfect += 1;
    }

    for (const [type, bucket] of byType) {
        console.log(
            `${type}: ${bucket.exams} exames · ${bucket.questions} questões · ` +
            `${bucket.complete} com bolinhas (${percent(bucket.complete / bucket.questions)}) · ` +
            `${bucket.perfect} exames completos`
        );
    }

    console.log(
        `\nTOTAL: ${report.length} exames · ${totalComplete}/${totalQuestions} ` +
        `questões com bolinhas (${percent(totalComplete / totalQuestions)})`
    );

    const worst = [...report]
        .filter((item) => item.error === null && factor(item) < 1)
        .sort((a, b) => factor(a) - factor(b) || b.questions - a.questions)
        .slice(0, 40);

    if (worst.length) {
        console.log("\nPiores exames:");
        for (const item of worst) {
            console.log(
                `  ${String(item.id).padStart(4)} ${percent(factor(item)).padStart(6)} ` +
                `${String(item.complete).padStart(3)}/${String(item.questions).padEnd(3)} ` +
                `pág ${String(item.pages).padStart(2)} txt ${String(item.textPages).padStart(2)} ` +
                `${item.subject} · ${item.title}`
            );
        }
    }

    const errors = report.filter((item) => item.error);
    if (errors.length) {
        console.log(`\nSem medição (${errors.length}):`);
        for (const item of errors.slice(0, 20)) {
            console.log(`  ${item.id} ${item.error} · ${item.title}`);
        }
    }
}

if (JSON_OUT) {
    fs.writeFileSync(JSON_OUT, JSON.stringify(report, null, 2));
    if (!QUIET) console.log(`\nRelatório: ${JSON_OUT}`);
}

console.warn = originalWarn;
