// =====================================================
// FRANCÊS — RECONSTRUÇÃO + CORRECÇÕES (pacote de 16)
//
// Os exames de Francês na base têm 7 a 59 questões: a
// extracção do enunciado falha porque as alternativas
// estão escritas na mesma linha ("A. … B. … C. …").
//
// Aqui o enunciado é relido do PDF com um leitor que
// parte essas linhas (ficheiro de origem = documento
// `exam` do exame) e, quando as 40/60 questões saem
// completas com 5 alternativas E a correcção tem
// resposta para todas, o exame é reconstruído e
// publicado.
//
// Uso:
//   node scripts/rebuild_frances_keys.mjs            (dry-run)
//   node scripts/rebuild_frances_keys.mjs --apply
// =====================================================

import "dotenv/config";
import fs from "fs";

import {
    sequelize,
    Exam,
    ExamDocument,
    ExamQuestion,
    Question,
    QuestionOption,
    Subject,
    Topic
} from "../src/models/index.js";

import PdfExtractionService from "../src/services/pdfExtractionService.js";
import ExamService from "../src/services/examService.js";

const APPLY = process.argv.includes("--apply");
const KEYFILE = ".scratch/uem2-keys.json";

const { keys } = JSON.parse(fs.readFileSync(KEYFILE, "utf8"));

// ---------------------------------------------
// Leitor de alternativas em linha
// ---------------------------------------------
// Só maiúsculas, e sempre em sequência A → E: o Francês
// numera as alternativas em A–E, enquanto as listas a
// ordenar ("a. … g.") são minúsculas e fazem parte do
// enunciado.
const splitLine = (line) => {

    const all = [...line.matchAll(/(?:^|[^\w])([A-E])[.)](?=\s|$)/g)];
    if (!all.length) return null;

    const order = ["A", "B", "C", "D", "E"];

    // Fica a sequência crescente: uma linha pode continuar
    // as alternativas da linha anterior ("D. …  E. …").
    const marks = [];
    let expected = order.indexOf(all[0][1]);

    for (const match of all) {
        const position = order.indexOf(match[1]);
        if (position < expected) continue;
        marks.push({
            letter: match[1],
            index: match.index,
            end: match.index + match[0].length
        });
        expected = position + 1;
    }

    // Última alternativa escrita sem pontuação
    // ("E f c g a e b d")
    if (marks.length && marks[marks.length - 1].letter === "D") {
        const bare = /(?:^|[^\w])(E)(?=\s)\s/g;
        bare.lastIndex = marks[marks.length - 1].end;
        const match = bare.exec(line);
        if (match) {
            marks.push({ letter: "E", index: match.index, end: match.index + match[0].length });
        }
    }

    const head = line.slice(0, marks[0].index).trim();
    const parts = [];

    for (let i = 0; i < marks.length; i++) {
        const from = marks[i].end;
        const to = i + 1 < marks.length ? marks[i + 1].index : line.length;
        parts.push({ letter: marks[i].letter, text: line.slice(from, to).trim() });
    }

    return { head, parts };
};

const FOOTER = /P[áa]gina\s*\d+\s*de\s*\d+/i;
const isOptionLine = (line) => /^[A-E][.)]\s/.test(line);

/**
 * Instrução de secção imediatamente antes da questão
 * ("Chassez l'intrus", "Mettez en ordre les textes
 * suivants"), para as questões que são só alternativas.
 */
const preambleOf = (text, index) => {

    const lines = text.slice(0, index)
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
        .filter((line) => !FOOTER.test(line))
        .filter((line) => !isOptionLine(line))
        .filter((line) => !/^\d{1,3}\s*[.)]/.test(line));

    const last = lines[lines.length - 1] || "";

    if (!last || last.length > 60) return "";
    return last;
};

const parseBlock = (block) => {

    const lines = block.split("\n").map((line) => line.trim()).filter(Boolean);

    const statement = [];
    const options = [];

    for (let index = 0; index < lines.length; index++) {

        const raw = index === 0
            ? lines[index].replace(/^\s*\d+\s*[.)]\s*/, "")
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
            const repeated = options.some((option) => option.letter === part.letter);
            if (!part.text.trim() || repeated) {
                if (options.length) options[options.length - 1].text += ` ${part.text}`;
                continue;
            }
            options.push({ ...part });
        }
    }

    // Última alternativa escrita sem pontuação, na linha
    // seguinte e sem marcador ("d c g f b e a  E f c g a e b d"):
    // só acontece nas questões de ordenação, em que A–D são
    // sequências de letras curtas.
    const last = options[options.length - 1];
    if (options.length === 4 && last && last.letter === "D") {
        const trailing = last.text.match(/\sE\s([A-Za-zà-ÿ]{1,4}(?:\s+[A-Za-zà-ÿ]{1,4})*)\s*$/);
        if (trailing) {
            options[options.length - 1] = {
                letter: "D",
                text: last.text.slice(0, trailing.index).trim()
            };
            options.push({ letter: "E", text: trailing[1].trim() });
        }
    }

    return {
        statement: statement.join(" ").replace(/\s+/g, " ").trim(),
        options
    };
};

/**
 * Cada número pode aparecer mais do que uma vez
 * (instruções do cabeçalho, cabeçalhos de página).
 * Fica a ocorrência que dá mais alternativas.
 */
const readExam = (text) => {

    const marks = [...text.matchAll(/(?:^|\n)\s*(\d{1,3})\s*[.)]\s+/g)];
    const positions = marks.map((mark) => mark.index);

    const best = new Map();

    for (let index = 0; index < marks.length; index++) {

        const number = Number(marks[index][1]);
        if (number < 1 || number > 80) continue;

        const start = marks[index].index;
        const next = positions.find((position) => position > start) ?? text.length;

        const parsed = parseBlock(text.slice(start, next));
        const current = best.get(number);

        if (!current || parsed.options.length > current.options.length) {

            // Questão que é só uma lista de alternativas
            // ("Chassez l'intrus"): fica com a instrução.
            if (parsed.statement.length < 30) {
                const preamble = preambleOf(text, start);
                if (preamble) {
                    parsed.statement = `${preamble} ${parsed.statement}`.trim();
                }
            }

            best.set(number, { number, ...parsed });
        }
    }

    return [...best.values()].sort((a, b) => a.number - b.number);
};

// ---------------------------------------------
const subjects = await Subject.findAll({ raw: true });
const byId = new Map(subjects.map((subject) => [Number(subject.id), subject.name]));

const exams = await Exam.findAll({
    where: { university_id: 1, status: "review" },
    raw: true
});

const targets = [];

for (const exam of exams) {
    if (byId.get(Number(exam.subject_id)) !== "Francês") continue;
    const key = keys.find((item) => item.subject === "Francês" && item.year === exam.year);
    if (key) targets.push({ exam, key });
}

const results = [];

for (const { exam, key } of targets.sort((a, b) => a.exam.year - b.exam.year)) {

    const document = await ExamDocument.findOne({
        where: { exam_id: exam.id, document_type: "exam" },
        raw: true
    });

    if (!document) {
        results.push({ exam, key, problems: ["sem PDF de enunciado"] });
        continue;
    }

    const { text } = await PdfExtractionService.readPdf(document.file_path);
    const parsed = readExam(text);

    const numbers = Object.keys(key.answers)
        .map(Number)
        .sort((a, b) => a - b);

    const byNumber = new Map(parsed.map((item) => [item.number, item]));

    const problems = [];
    const plan = [];
    const skipped = [];

    for (const number of numbers) {

        const answer = key.answers[number];
        const question = byNumber.get(number);

        const options = (question?.options || []).filter((option) => option.text);
        const letters = options.map((option) => option.letter);

        // Item defeituoso na origem: o PDF não tem alternativas
        // E a correcção não tem resposta. As duas fontes
        // concordam que a pergunta não é respondível, por isso
        // fica de fora do exame em vez de bloquear a publicação.
        if (!answer?.letters && options.length !== 5) {
            skipped.push(number);
            continue;
        }

        if (!answer?.letters) {
            problems.push(`Q${number}: correcção sem resposta (${answer?.mark || "-"})`);
            continue;
        }

        if (!question) {
            problems.push(`Q${number}: questão não encontrada no PDF`);
            continue;
        }

        if (options.length !== 5 || new Set(letters).size !== 5) {
            problems.push(`Q${number}: ${options.length} alternativas`);
            continue;
        }

        if (!letters.includes(answer.letters)) {
            problems.push(`Q${number}: alternativa ${answer.letters} não existe`);
            continue;
        }

        plan.push({
            number,
            statement: question.statement,
            options,
            key: answer.letters
        });
    }

    results.push({ exam, key, problems, plan, skipped, document });
}

console.log("exame | ano | questões prontas | base | problemas\n");

for (const item of results) {

    const head =
        `#${String(item.exam.id).padStart(4)} ` +
        `${item.exam.year} ` +
        `${String(item.plan?.length ?? 0).padStart(2)} q ` +
        `(base ${item.exam.total_questions})`;

    console.log(
        item.problems?.length
            ? `BLOQ ${head} — ${item.problems.slice(0, 3).join("; ")}` +
              (item.problems.length > 3 ? ` (+${item.problems.length - 3})` : "")
            : `OK   ${head}` +
              (item.skipped?.length ? ` | fora: Q${item.skipped.join(", Q")}` : "")
    );
}

const ready = results.filter((item) => item.plan?.length && !item.problems.length);

console.log(`\nprontos: ${ready.length}`);

if (!APPLY) {
    console.log("MODO: dry-run (use --apply)");
    await sequelize.close();
    process.exit(0);
}

for (const item of ready) {

    const examId = item.exam.id;
    console.log(`\n#${examId} Francês ${item.exam.year}`);

    const previous = await ExamQuestion.findAll({ where: { exam_id: examId }, raw: true });
    const removable = [];

    for (const link of previous) {
        const others = await ExamQuestion.count({ where: { question_id: link.question_id } });
        if (others > 1) continue;
        removable.push(link.question_id);
    }

    await ExamQuestion.destroy({ where: { exam_id: examId } });

    if (removable.length) {
        await QuestionOption.destroy({ where: { question_id: removable } });
        await Question.destroy({ where: { id: removable } });
    }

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
            status: true
        });

        for (const option of plan.options) {
            await QuestionOption.create({
                question_id: question.id,
                option_letter: option.letter,
                option_text: option.text,
                is_correct: option.letter === plan.key ? 1 : 0
            });
        }

        await ExamQuestion.create({
            exam_id: examId,
            question_id: question.id,
            question_number: plan.number,
            marks: 1
        });
    }

    await Exam.update(
        {
            total_questions: item.plan.length,
            total_marks: item.plan.length,
            description:
                `Enunciado e respostas da correcção comentada AdmissaoMZ (${item.key.source}). ` +
                `Correcção independente, não é gabarito oficial da UEM.` +
                (item.skipped?.length
                    ? ` Ficaram de fora ${item.skipped.length} item(ns) sem alternativas ` +
                      `nem resposta na origem (Q${item.skipped.join(", Q")}).`
                    : "")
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
