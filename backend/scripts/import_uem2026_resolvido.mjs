// =====================================================
// UEM 2026 — CADERNOS RESOLVIDOS
//
// O pacote "UEM_2026_AdmissaoMZ_Resolvido.zip" traz 17
// cadernos com as 40 questões de cada prova e a resposta
// de cada uma.
//
// Este script:
//   1. lê o enunciado do caderno (secção a partir de
//      "Disciplina:") e fica com as 40 questões cujos
//      números existem na correcção;
//   2. confirma que cada uma tem 5 alternativas (A–E);
//   3. substitui as questões do exame UEM 2026 que está
//      em revisão (a extração anterior tinha 0 ou 29
//      questões, sem gabarito);
//   4. aplica a resposta de cada questão;
//   5. publica.
//
// Só mexe em exames em `review`: os já publicados ficam
// como estão.
//
// Uso:
//   node scripts/import_uem2026_resolvido.mjs            (dry-run)
//   node scripts/import_uem2026_resolvido.mjs --apply
// =====================================================

import "dotenv/config";
import fs from "fs";
import path from "path";

import {
    sequelize,
    Exam,
    ExamQuestion,
    Question,
    QuestionOption,
    Subject,
    Topic
} from "../src/models/index.js";

import PdfExtractionService from "../src/services/pdfExtractionService.js";
import { normalizeLayout, isUsable } from "./lib/upLayout.mjs";
import ExamService from "../src/services/examService.js";

const DIR = ".scratch/uem2/uem2026";
const APPLY = process.argv.includes("--apply");

// ficheiro do caderno -> disciplina na base
const FILES = {
    "Filosofia": ["Filosofia", "AdmissaoMZ_UEM_2026_Filosofia.pdf"],
    "Física-I": ["Física-I", "AdmissaoMZ_UEM_2026_Fisica.pdf"],
    "Francês": ["Francês", "AdmissaoMZ_UEM_2026_Frances.pdf"],
    "Geografia-I": ["Geografia-I", "AdmissaoMZ_UEM_2026_Geografia-I.pdf"],
    "Geografia-II": ["Geografia-II", "AdmissaoMZ_UEM_2026_Geografia-II.pdf"],
    "História-I": ["História-I", "AdmissaoMZ_UEM_2026_Historia-I.pdf"],
    "História-II": ["História-II", "AdmissaoMZ_UEM_2026_Historia-II.pdf"],
    "Inquérito Sociolinguístico": ["Inquérito Sociolinguístico", "AdmissaoMZ_UEM_2026_Inquerito-Socio-Linguistico.pdf"],
    "Matemática-I": ["Matemática-I", "AdmissaoMZ_UEM_2026_Matematica-I.pdf"],
    "Matemática-II": ["Matemática-II", "AdmissaoMZ_UEM_2026_Matematica-II.pdf"],
    "Matemática-III": ["Matemática-III", "AdmissaoMZ_UEM_2026_Matematica-III.pdf"],
    "Prova Escrita de Música": ["Prova Escrita de Música", "AdmissaoMZ_UEM_2026_Musica.pdf"],
    "Português-I": ["Português-I", "AdmissaoMZ_UEM_2026_Portugues-I.pdf"],
    "Português-II": ["Português-II", "AdmissaoMZ_UEM_2026_Portugues-II.pdf"],
    "Português-III": ["Português-III", "AdmissaoMZ_UEM_2026_Portugues-III.pdf"],
    "Química-II": ["Química-II", "AdmissaoMZ_UEM_2026_Quimica-II.pdf"],
    "Prova Escrita de Teatro": ["Prova Escrita de Teatro", "AdmissaoMZ_UEM_2026_TEATRO.pdf"]
};

const { keys } = JSON.parse(fs.readFileSync(".scratch/uem2-keys.json", "utf8"));

const subjects = await Subject.findAll({ raw: true });
const byName = new Map(subjects.map((subject) => [subject.name, Number(subject.id)]));

const exams = await Exam.findAll({
    where: { university_id: 1, year: 2026, status: "review" },
    raw: true
});

// -----------------------------------------------------
// Lê o enunciado do caderno e devolve as questões na
// ordem da correcção (1..40)
// -----------------------------------------------------
// Alternativas escritas na mesma linha
// ("A. x B. y C. z D. w E. v")
const splitLine = (line) => {

    const found = [...line.matchAll(/(?:^|[^\w])([A-Ea-e])[.)](?=\s|$)/g)];
    if (!found.length) return null;

    const head = line.slice(0, found[0].index).trim();
    const parts = [];

    for (let i = 0; i < found.length; i++) {
        const start = found[i].index + found[i][0].length;
        const end = i + 1 < found.length ? found[i + 1].index : line.length;
        parts.push({
            letter: found[i][1].toUpperCase(),
            text: line.slice(start, end).trim()
        });
    }

    return { head, parts };
};

/**
 * Alguns cadernos (Português II) têm as páginas 
 * intercaladas: o extractor normal não encontra as
 * questões. Aqui procuramos os marcadores "41." …
 * "80." no texto e ficamos com a primeira ocorrência
 * de cada um.
 */
const readInterleaved = (body) => {

    const marks = [...body.matchAll(/(?:^|\n)\s*(\d{1,3})\.\s+/g)];
    const first = new Map();

    for (const mark of marks) {
        const number = Number(mark[1]);
        if (!first.has(number)) first.set(number, mark.index);
    }

    const numbers = [...first.keys()]
        .filter((number) => number >= 1 && number <= 120)
        .sort((a, b) => a - b);

    const out = new Map();

    for (const number of numbers) {

        const start = first.get(number);
        const next = Math.min(
            ...marks.map((mark) => mark.index).filter((index) => index > start),
            body.length
        );

        const lines = body
            .slice(start, next)
            .split("\n")
            .map((line) => line.trim())
            .filter(Boolean);

        const statement = [];
        const options = [];

        for (let index = 0; index < lines.length; index++) {

            const raw = index === 0
                ? lines[index].replace(/^\s*\d+\s*\.\s*/, "")
                : lines[index];

            const split = splitLine(raw);

            if (!split) {
                if (options.length) options[options.length - 1].text += ` ${raw}`;
                else statement.push(raw);
                continue;
            }

            if (split.head) {
                if (options.length) options[options.length - 1].text += ` ${split.head}`;
                else statement.push(split.head);
            }

            for (const part of split.parts) {
                // "A." repetido ou vazio é ruído de layout
                const repeated = options.some((option) => option.letter === part.letter);
                if (!part.text.trim() || repeated) {
                    if (options.length) options[options.length - 1].text += ` ${part.text}`;
                    continue;
                }
                options.push({ ...part });
            }
        }

        out.set(number, {
            question_number: number,
            statement: statement.join(" ").replace(/\s+/g, " ").trim(),
            options
        });
    }

    return out;
};

const readCaderno = async (file, numbers) => {

    const { text } = await PdfExtractionService.readPdf(path.join(DIR, file));

    // O caderno começa pelas resoluções; o enunciado
    // retyped começa no cabeçalho "Disciplina:".
    const start = text.indexOf("Disciplina:");
    const body = start >= 0 ? text.slice(start) : text;

    const extracted = PdfExtractionService
        .extractQuestions(normalizeLayout(body))
        .filter(isUsable);

    const byNumber = new Map();

    for (const question of extracted) {
        if (byNumber.has(question.question_number)) continue;
        byNumber.set(question.question_number, question);
    }

    const pick = (target) => {
        const found = new Map();
        for (const number of target) {
            if (byNumber.has(number)) found.set(number, byNumber.get(number));
            else if (byNumber.has(number - 40)) found.set(number, byNumber.get(number - 40));
        }
        return found;
    };

    let result = pick(numbers);
    if (result.size === numbers.length) return result;

    // Enunciado intercalado com as resoluções
    const interleaved = readInterleaved(body);

    const fromInterleaved = (target) => {
        const found = new Map();
        for (const number of target) {
            const question =
                interleaved.get(number) || interleaved.get(number - 40);
            if (question) found.set(number, question);
            else if (result.has(number)) found.set(number, result.get(number));
        }
        return found;
    };

    result = fromInterleaved(numbers);

    return result;
};

const results = [];

for (const key of keys.filter((item) => item.year === 2026)) {

    const entry = FILES[key.subject];
    if (!entry) continue;

    const [subjectName, file] = entry;
    const subjectId = byName.get(subjectName);

    const exam = exams.find((item) => Number(item.subject_id) === subjectId);

    const result = { subject: subjectName, exam, file, problems: [], plan: [] };

    if (!exam) {
        result.reason = "sem exame UEM 2026 em revisão";
        results.push(result);
        continue;
    }

    const numbers = Object.keys(key.answers)
        .map(Number)
        .sort((a, b) => a - b);

    const byNumber = await readCaderno(file, numbers);

    // Só se aproveita a questão se a correcção tiver uma
    // resposta inequívoca para ela.
    for (const [index, number] of numbers.entries()) {

        const answer = key.answers[number];
        const question = byNumber.get(number);

        if (!answer?.letters) {
            result.problems.push(`Q${index + 1}: correcção sem resposta (${answer?.mark || "-"})`);
            continue;
        }

        if (!question) {
            result.problems.push(`Q${index + 1}: questão não encontrada no caderno`);
            continue;
        }

        const options = (question.options || [])
            .map((option) => ({
                option_letter: String(
                    option.option_letter ?? option.letter ?? ""
                ).toUpperCase(),
                option_text: String(
                    option.option_text ?? option.text ?? ""
                ).trim()
            }))
            .filter((option) => option.option_text);

        const letters = options.map((option) => option.option_letter);

        if (options.length !== 5 || new Set(letters).size !== 5) {
            result.problems.push(`Q${index + 1}: ${options.length} alternativas (${letters.join(",")})`);
            continue;
        }

        if (!letters.includes(answer.letters)) {
            result.problems.push(`Q${index + 1}: alternativa ${answer.letters} não existe`);
            continue;
        }

        result.plan.push({
            number: index + 1,
            statement: String(question.statement).trim(),
            options,
            key: answer.letters,
            flagged: Boolean(answer.flagged),
            note: answer.note || ""
        });
    }

    results.push(result);
}

// -----------------------------------------------------
// Relatório
// -----------------------------------------------------
console.log("exame | caderno | questões prontas | problemas\n");

for (const item of results) {

    const head =
        `${String(item.exam?.id ?? "--").padStart(4)} ` +
        `${item.subject.padEnd(26)} ` +
        `${String(item.plan.length).padStart(2)}/40 ` +
        `${item.exam ? `${item.exam.total_questions}q na base` : "-"}`;

    console.log(
        item.problems.length
            ? `BLOQ ${head} — ${item.problems.slice(0, 3).join("; ")}` +
              (item.problems.length > 3 ? ` (+${item.problems.length - 3})` : "")
            : `OK   ${head} ressalvas=${item.plan.filter((plan) => plan.flagged).length}`
    );
}

// Amostra: primeira questão de cada exame pronto
for (const item of results.filter((entry) => entry.exam && entry.problems.length === 0)) {
    const first = item.plan[0];
    console.log(
        `\n#${item.exam.id} ${item.subject} Q1 [${first.key}]: ` +
        `${first.statement.slice(0, 90)}…`
    );
}

const ready = results.filter((item) => item.problems.length === 0 && item.exam);

fs.mkdirSync(".scratch", { recursive: true });
fs.writeFileSync(
    ".scratch/uem2026-resolvido.json",
    JSON.stringify(
        results.map((item) => ({
            exam_id: item.exam?.id ?? null,
            subject: item.subject,
            file: item.file,
            questions: item.plan.length,
            problems: item.problems,
            ressalvas: item.plan.filter((plan) => plan.flagged).map((plan) => ({
                number: plan.number,
                note: plan.note
            }))
        })),
        null,
        1
    )
);

console.log(`\nprontos a importar: ${ready.length}`);

if (!APPLY) {
    console.log("MODO: dry-run (use --apply)");
    await sequelize.close();
    process.exit(0);
}

// -----------------------------------------------------
// Aplicação
// -----------------------------------------------------
for (const item of ready) {

    const examId = item.exam.id;

    console.log(`\n#${examId} ${item.subject}`);

    const previous = await ExamQuestion.findAll({ where: { exam_id: examId }, raw: true });

    // Só apagamos questões que não estejam a ser usadas
    // por outro exame.
    const removed = [];

    for (const link of previous) {
        const others = await ExamQuestion.count({
            where: { question_id: link.question_id }
        });

        if (others > 1) continue;

        removed.push(link.question_id);
        await ExamQuestion.destroy({ where: { id: link.id } });
    }

    await ExamQuestion.destroy({ where: { exam_id: examId } });

    if (removed.length) {
        await QuestionOption.destroy({ where: { question_id: removed } });
        await Question.destroy({ where: { id: removed } });
    }

    // As questões precisam de um tópico (coluna NOT NULL)
    const [topic] = await Topic.findOrCreate({
        where: { subject_id: Number(item.exam.subject_id), name: item.exam.title },
        defaults: {
            subject_id: Number(item.exam.subject_id),
            name: item.exam.title,
            slug: item.exam.title
                .normalize("NFD")
                .replace(/[\u0300-\u036f]/g, "")
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, "-")
                .replace(/^-+|-+$/g, ""),
            status: true
        }
    });

    for (const plan of item.plan) {

        const question = await Question.create({
            topic_id: topic.id,
            statement: plan.statement,
            type: "multiple_choice",
            difficulty: "medium",
            explanation: null,
            marks: 1,
            status: 1
        });

        for (const option of plan.options) {
            const letter = String(option.option_letter).toUpperCase();
            await QuestionOption.create({
                question_id: question.id,
                option_letter: letter,
                option_text: String(option.option_text).trim(),
                is_correct: letter === plan.key ? 1 : 0
            });
        }

        await ExamQuestion.create({
            exam_id: examId,
            question_id: question.id,
            question_number: plan.number,
            marks: 1
        });
    }

    const ressalvas = item.plan.filter((plan) => plan.flagged).length;

    await Exam.update(
        {
            total_questions: item.plan.length,
            total_marks: item.plan.length,
            description:
                `Questões e respostas do caderno resolvido AdmissaoMZ UEM 2026 (${item.file}). ` +
                `Resolução independente, não é gabarito oficial da UEM.` +
                (ressalvas ? ` ${ressalvas} item(ns) com ressalva na resolução.` : "")
        },
        { where: { id: examId } }
    );

    try {
        const published = await ExamService.publish(examId);
        console.log(`  publicado: ${published.title} (${published.total_questions}q)`);
    } catch (error) {
        console.log(`  FALHOU a publicar: ${error.message}`);
    }
}

await sequelize.close();
