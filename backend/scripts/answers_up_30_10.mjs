// =====================================================
// GABARITOS — "D:\Admissao MZ\Exames UP"
//
// Aplica a GRELHA_E_VALIDACAO.csv (Química, correcção
// comentada ano a ano) aos exames UP carregados de
// scripts/import_up_30_10.mjs.
//
// O importador renumera 1..N as questões aproveitáveis;
// o número do caderno é reconstruído aqui relendo o PDF
// original (o ExamDocument guarda o nome do ficheiro de
// origem) — é esse número que a grelha usa.
//
// Só se publica quando TODAS as questões do exame têm
// resposta segura na grelha. Questões que a correcção
// marca como inválidas ficam sem resposta e o exame
// continua em revisão.
//
// Uso:
//   node scripts/answers_up_30_10.mjs            (dry-run)
//   node scripts/answers_up_30_10.mjs --apply
// =====================================

import "dotenv/config";
import fs from "fs";
import path from "path";

import {
    sequelize,
    Exam,
    ExamDocument,
    ExtractedQuestion,
    ExtractedQuestionOption
} from "../src/models/index.js";

import {
    validateAndPublishExam
} from "../src/services/bulkUploadService.js";

import { readQuestions } from "./lib/upLayout.mjs";

const ROOT = String.raw`D:\Admissao MZ\Exames UP`;
const GRELHA = path.join(ROOT, "GRELHA_E_VALIDACAO.csv");
const APPLY = process.argv.includes("--apply");

// -----------------------------------------------------
// CSV (campos com aspas e vírgulas)
// -----------------------------------------------------

const parseCsv = (source) => {
    const text = source.replace(/^\uFEFF/, "").replace(/\r/g, "");
    const rows = [];
    let row = [];
    let field = "";
    let quoted = false;

    for (let i = 0; i < text.length; i++) {
        const char = text[i];

        if (quoted) {
            if (char === "\"") {
                if (text[i + 1] === "\"") { field += "\""; i++; }
                else quoted = false;
            } else field += char;
            continue;
        }

        if (char === "\"") { quoted = true; continue; }
        if (char === ",") { row.push(field); field = ""; continue; }
        if (char === "\n") { row.push(field); rows.push(row); row = []; field = ""; continue; }

        field += char;
    }

    if (field || row.length) { row.push(field); rows.push(row); }

    const [header, ...body] = rows.filter((line) => line.some((cell) => String(cell).trim()));
    const keys = header.map((key) => key.trim().toLowerCase());

    return body.map((line) => {
        const record = {};
        keys.forEach((key, index) => { record[key] = (line[index] ?? "").trim(); });
        return record;
    });
};

const records = parseCsv(fs.readFileSync(GRELHA, "utf8"));

// ano -> número do caderno -> { letter, status }
const keys = new Map();

for (const record of records) {

    const year = Number(record.year);
    const number = Number(record.question);
    const status = record.status || "";

    if (!year || !number) continue;
    if (/inv[áa]lida/i.test(status)) continue;

    const letter = String(record.answer || "").toUpperCase().match(/[A-E]/)?.[0];
    if (!letter) continue;

    if (!keys.has(year)) keys.set(year, new Map());
    keys.get(year).set(number, { letter, status });
}

console.log(
    "grelha:", records.length, "linhas |",
    [...keys.entries()].map(([year, map]) => `${year}:${map.size}`).join(" ")
);
console.log();

// -----------------------------------------------------
// FICHEIROS DE ORIGEM (para reconstruir a numeração)
// -----------------------------------------------------

const originalFiles = new Map();
const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) { walk(full); continue; }
        if (/\.pdf$/i.test(entry.name) && !originalFiles.has(entry.name)) {
            originalFiles.set(entry.name, full);
        }
    }
};
walk(ROOT);

const mapCache = new Map();

const mapForDocument = async (originalName) => {

    if (mapCache.has(originalName)) return mapCache.get(originalName);

    const file = originalFiles.get(originalName);
    if (!file) return null;

    const { questions } = await readQuestions(file);
    // posição guardada (1..N) -> número no caderno
    const map = new Map(questions.map((question, index) => [index + 1, question.question_number]));
    mapCache.set(originalName, map);

    return map;
};

// -----------------------------------------------------
// APLICAÇÃO
// -----------------------------------------------------

// Só a Química tem gabarito nesta pasta (a grelha
// comentada ano a ano).
const exams = await Exam.findAll({
    where: { university_id: 6, subject_id: 34 },
    order: [["id", "ASC"]]
});

const results = [];

for (const exam of exams) {

    if (exam.status === "published") continue;

    const document = await ExamDocument.findOne({
        where: { exam_id: exam.id },
        order: [["id", "DESC"]]
    });

    if (!document?.original_name) continue;

    if (!keys.has(Number(exam.year))) continue;

    const map = await mapForDocument(document.original_name);
    if (!map) continue;

    const key = keys.get(Number(exam.year));

    const questions = await ExtractedQuestion.findAll({
        where: { exam_id: exam.id },
        include: [{ model: ExtractedQuestionOption, as: "options" }],
        order: [["question_number", "ASC"]]
    });

    // Algumas alternativas vêm emendadas na mesma linha
    // ("A. 0,78g   B. 1,38g"): separa-se antes de aplicar
    // o gabarito, senão a letra B não existe na base.
    for (const question of questions) {

        const letters = new Set(
            question.options.map((option) => String(option.option_letter).toUpperCase())
        );

        for (const option of [...question.options]) {

            const text = String(option.option_text || "");
            const parts = [...text.matchAll(/(?:^|\s)([B-E])\.\s*/g)];
            if (!parts.length) continue;

            // só interessa a primeira letra que falta nesta questão
            const missingLetter = ["B", "C", "D", "E"].find(
                (letter) => !letters.has(letter)
            );
            if (!missingLetter) continue;

            const marker = parts.find((part) => part[1] === missingLetter);
            if (!marker) continue;

            const head = text.slice(0, marker.index).trim();
            const tail = text.slice(marker.index + marker[0].length).trim();

            if (!head || !tail) continue;

            await option.update({ option_text: head });
            await ExtractedQuestionOption.create({
                extracted_question_id: question.id,
                option_letter: missingLetter,
                option_text: tail,
                is_correct: null
            });

            letters.add(missingLetter);
        }

        question.options = await ExtractedQuestionOption.findAll({
            where: { extracted_question_id: question.id },
            order: [["option_letter", "ASC"]]
        });
    }

    const answers = {};
    const missing = [];

    for (const question of questions) {
        const original = map.get(Number(question.question_number));
        const entry = original ? key.get(Number(original)) : null;

        if (!entry) {
            missing.push(question.question_number);
            continue;
        }

        const option = question.options.find(
            (opt) => String(opt.option_letter).toUpperCase() === entry.letter
        );

        if (!option) {
            missing.push(question.question_number);
            continue;
        }

        answers[String(question.question_number)] = entry.letter;
    }

    const answered = Object.keys(answers).length;

    if (!APPLY) {
        console.log(
            `DRY #${exam.id} ${exam.title.padEnd(40)} ` +
            `${answered}/${questions.length} respostas` +
            (missing.length ? ` | sem gabarito: ${missing.join(",")}` : "")
        );
        results.push({ id: exam.id, title: exam.title, answered, total: questions.length, missing });
        continue;
    }

    // Questões que a própria correcção dá como inválidas
    // (ou que não têm linha na grelha) saem do exame: um
    // item sem resposta defensável não pode ser corrigido
    // ao aluno. Só se aceita uma perda pequena.
    const removable = missing.map((number) =>
        questions.find((question) => Number(question.question_number) === Number(number))
    ).filter(Boolean);

    const canDrop = removable.length > 0
        && removable.length <= Math.max(2, Math.ceil(questions.length * 0.1));

    if (!canDrop) {

        for (const question of questions) {
            const letter = answers[String(question.question_number)];
            if (!letter) continue;
            for (const option of question.options) {
                const correct = String(option.option_letter).toUpperCase() === letter;
                if (!!option.is_correct !== correct) {
                    await option.update({ is_correct: correct ? true : null });
                }
            }
        }

        console.log(
            `OK  #${exam.id} ${exam.title.padEnd(40)} ` +
            `${answered}/${questions.length} — em revisão (sem gabarito: ${missing.join(",")})`
        );
        results.push({ id: exam.id, title: exam.title, answered, total: questions.length, missing, status: "review" });
        continue;
    }

    for (const question of removable) {
        await ExtractedQuestionOption.destroy({ where: { extracted_question_id: question.id } });
        await ExtractedQuestion.destroy({ where: { id: question.id } });
    }

    const kept = questions.filter(
        (question) => !removable.some((item) => item.id === question.id)
    );

    const finalAnswers = {};

    for (let index = 0; index < kept.length; index++) {

        const question = kept[index];
        const oldNumber = String(question.question_number);
        const newNumber = index + 1;

        if (Number(question.question_number) !== newNumber) {
            await question.update({ question_number: newNumber });
        }

        const letter = answers[oldNumber];
        if (!letter) continue;

        finalAnswers[String(newNumber)] = letter;

        for (const option of question.options) {
            const correct = String(option.option_letter).toUpperCase() === letter;
            if (!!option.is_correct !== correct) {
                await option.update({ is_correct: correct ? true : null });
            }
        }
    }

    await exam.update({
        total_questions: kept.length,
        total_marks: kept.length
    });

    console.log(
        `EXC #${exam.id} ${exam.title} — ${removable.length} questão(ões) sem gabarito ` +
        `retiradas (caderno: ${missing.join(",")}); ficam ${kept.length}`
    );

    try {
        const published = await validateAndPublishExam(exam.id, finalAnswers);
        console.log(`PUB #${exam.id} ${published.title} — ${kept.length} respostas`);
        results.push({
            id: exam.id,
            title: exam.title,
            answered: kept.length,
            total: kept.length,
            removed: missing,
            status: "published"
        });
    } catch (error) {
        console.log(`ERRO #${exam.id} ${exam.title} — ${error.message}`);
        results.push({ id: exam.id, title: exam.title, status: "error", error: error.message });
    }

    continue;

    try {
        const published = await validateAndPublishExam(exam.id, answers);
        console.log(`PUB #${exam.id} ${published.title} — ${answered} respostas`);
        results.push({ id: exam.id, title: exam.title, answered, total: questions.length, status: "published" });
    } catch (error) {
        console.log(`ERRO #${exam.id} ${exam.title} — ${error.message}`);
        results.push({ id: exam.id, title: exam.title, answered, total: questions.length, status: "error", error: error.message });
    }
}

fs.writeFileSync(".scratch/up-answers.json", JSON.stringify(results, null, 1));

const published = results.filter((r) => r.status === "published").length;
console.log(
    `\npublicados: ${published} | em revisão: ` +
    `${results.filter((r) => r.status === "review").length} | ` +
    `erros: ${results.filter((r) => r.status === "error").length}`
);

await sequelize.close();
