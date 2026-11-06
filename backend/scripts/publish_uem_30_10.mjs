// =====================================================
// APLICA AS CORRECÇÕES UEM E PUBLICA OS EXAMES
//
// Lê as chaves de .scratch/uem-keys.json (produzidas por
// scripts/uem_keys_30_10.mjs) e, para cada exame UEM em
// revisão, tenta aplicar as respostas:
//
//   • a numeração da correcção tem de ser contínua e
//     corresponder 1:1 às questões do exame (1..N ou
//     41..40+N);
//   • cada questão tem de ter uma letra única — ficam de
//     fora as ambíguas (A/B), pendentes, anuladas e as
//     que a correcção marca com "?"
//     (a ressalva "*" é aceite: continua a ser uma só
//      resposta proposta);
//   • a alternativa com essa letra tem de existir no
//     exame.
//
// Só publica (ExamService.publish) quando TODAS as
// questões ficam com exactamente uma resposta.
//
// Uso:
//   node scripts/publish_uem_30_10.mjs            (dry-run)
//   node scripts/publish_uem_30_10.mjs --apply
// =====================================================

import "dotenv/config";
import fs from "fs";

import {
    sequelize,
    Exam,
    ExamQuestion,
    QuestionOption,
    Question,
    Subject
} from "../src/models/index.js";

import ExamService from "../src/services/examService.js";

const KEYS = JSON.parse(fs.readFileSync(".scratch/uem-keys.json", "utf8"));
const APPLY = process.argv.includes("--apply");

const keys = new Map(KEYS.keys.map((item) => [item.key, item]));

const romanVariant = (name) => {
    const match = String(name || "").match(/[- ](IV|I{1,3})$/);
    if (!match) return "";
    return match[1] === "IV" ? "4" : match[1];
};

const subjects = await Subject.findAll({ raw: true });
const byId = new Map(subjects.map((subject) => [Number(subject.id), subject]));

const exams = await Exam.findAll({
    where: { university_id: 1, status: "review" },
    raw: true,
    order: [["subject_id", "ASC"], ["year", "ASC"]]
});

const findKey = (subjectName, year) => {

    const baseName = String(subjectName).replace(/[- ](IV|I{1,3})$/, "");
    const variant = romanVariant(subjectName);

    return (
        keys.get(`${baseName}|${year}|${variant}`) ||
        keys.get(`${baseName}|${year}|`) ||
        keys.get(`${subjectName}|${year}|${variant}`)
    );
};

const evaluate = async (exam, subject, key) => {

    const numbers = Object.keys(key.answers).map(Number).sort((a, b) => a - b);
    const questions = await ExamQuestion.findAll({
        where: { exam_id: exam.id },
        order: [["question_number", "ASC"]],
        raw: true
    });

    const problems = [];

    if (numbers.length !== questions.length) {
        problems.push(
            `correcção com ${numbers.length} respostas, exame com ${questions.length} questões`
        );
        return { exam, subject, key, problems, plan: [] };
    }

    const offset = numbers[0] - 1;

    if (![0, 40].includes(offset)) {
        problems.push(`numeração da correcção começa em ${numbers[0]}`);
    }

    const plan = [];

    for (const question of questions) {

        // Questões que são só instrução do caderno
        // ("Passe para a pergunta seguinte") não são
        // questões: ficam assinaladas para limpeza.
        const statement = await Question.findByPk(question.question_id, { raw: true });

        if (/^passe\s+para\s+a\s+(pergunta|quest[ãa]o)\s+seguinte/i.test(
            String(statement?.statement || "").trim()
        )) {
            problems.push(`Q${question.question_number}: instrução do caderno, não é questão`);
            continue;
        }

        const answer = key.answers[question.question_number + offset];

        if (!answer || !answer.letters) {
            problems.push(`Q${question.question_number}: correcção sem letra (${answer?.mark || "-"})`);
            continue;
        }

        if (answer.letters.includes("/")) {
            problems.push(`Q${question.question_number}: ${answer.letters} (ambígua)`);
            continue;
        }

        if (["?", "/", "P", "X"].includes(answer.mark)) {
            problems.push(`Q${question.question_number}: ${answer.letters} (${answer.mark})`);
            continue;
        }

        const options = await QuestionOption.findAll({
            where: { question_id: question.question_id },
            raw: true
        });

        const correct = options.find(
            (option) => String(option.option_letter).toUpperCase() === answer.letters
        );

        if (!correct) {
            problems.push(`Q${question.question_number}: alternativa ${answer.letters} não existe`);
            continue;
        }

        plan.push({
            question,
            correct,
            options,
            keyNumber: question.question_number + offset,
            ressalva: answer.mark === "*"
        });
    }

    return { exam, subject, key, problems, plan };
};

const results = [];

for (const exam of exams) {

    const subject = byId.get(Number(exam.subject_id));
    if (!subject) continue;

    const key = findKey(subject.name, exam.year);
    if (!key) continue;

    results.push(await evaluate(exam, subject, key));
}

const ready = results.filter((item) => item.problems.length === 0);
const blocked = results.filter((item) => item.problems.length > 0);

console.log(`exames em revisão com correcção: ${results.length}`);
console.log(`prontos a publicar: ${ready.length} | bloqueados: ${blocked.length}\n`);

for (const item of ready) {
    const ressalvas = item.plan.filter((entry) => entry.ressalva).length;

    console.log(
        `OK   #${String(item.exam.id).padStart(4)} ${item.subject.name.padEnd(12)} ${item.exam.year} ` +
        `${String(item.plan.length).padStart(2)}q  ` +
        `ressalvas=${ressalvas}` +
        (item.skipped?.length ? ` saltadas=${item.skipped.join(",")}` : "") +
        `  ${item.key.source}`
    );
}

console.log("\n--- bloqueados ---");
for (const item of blocked) {
    const reasons = [...new Set(item.problems.map((problem) => problem.replace(/^Q\d+:\s*/, "")))];
    console.log(
        `     #${String(item.exam.id).padStart(4)} ${item.subject.name.padEnd(12)} ${item.exam.year} ` +
        `${String(item.exam.total_questions).padStart(2)}q — ${reasons.slice(0, 3).join("; ")}` +
        (reasons.length > 3 ? ` (+${reasons.length - 3})` : "")
    );
}

fs.writeFileSync(
    ".scratch/uem-publish.json",
    JSON.stringify(
        {
            ready: ready.map((item) => ({
                exam_id: item.exam.id,
                subject: item.subject.name,
                year: item.exam.year,
                questions: item.plan.length,
                skipped: item.skipped || [],
                ressalvas: item.plan
                    .filter((entry) => entry.ressalva)
                    .map((entry) => entry.keyNumber),
                source: item.key.source
            })),
            blocked: blocked.map((item) => ({
                exam_id: item.exam.id,
                subject: item.subject.name,
                year: item.exam.year,
                questions: item.exam.total_questions,
                problems: item.problems
            }))
        },
        null,
        1
    )
);

if (!APPLY) {
    console.log("\nMODO: dry-run (use --apply)");
    await sequelize.close();
    process.exit(0);
}

// --- aplicação ----------------------------------------

for (const item of ready) {

    console.log(`\n#${item.exam.id} ${item.subject.name} ${item.exam.year}`);

    for (const { question, correct, options } of item.plan) {

        for (const option of options) {
            const value = Number(option.id) === Number(correct.id);
            if (Boolean(option.is_correct) !== value) {
                await QuestionOption.update(
                    { is_correct: value },
                    { where: { id: option.id } }
                );
            }
        }

    }

    try {
        const published = await ExamService.publish(item.exam.id);
        console.log(`  publicado: ${published.title}`);
        item.published = true;
    } catch (error) {
        console.log(`  FALHOU a publicar: ${error.message}`);
        item.published = false;
    }
}

const publishedCount = ready.filter((item) => item.published).length;
console.log(`\npublicados: ${publishedCount}/${ready.length}`);

await sequelize.close();
