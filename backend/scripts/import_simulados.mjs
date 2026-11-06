// =====================================================
// SIMULADOS AdmissaoMZ — BIOLOGIA, MATEMÁTICA e FÍSICA 14–20
//
// Os cadernos novos vêm no mesmo formato dos simulados de
// Química/Física já carregados: cada questão é um recorte
// de uma prova UEM e o último anexo ("ORIGEM DAS
// PERGUNTAS") diz de onde veio:
//
//   Nova n.º | Ano/prova | Original | Pág. PDF | Opções
//
// O anexo está em duas tabelas lado a lado (01–20 e
// 21–40). Este script lê esse anexo, liga cada linha à
// questão UEM correspondente (ano + variante + número) e
// reconstrói o simulado com o enunciado, as alternativas e
// o gabarito que já estão na base. Quando a questão de
// origem não tem gabarito (ou não existe), entra outra
// questão UEM já corrigida da mesma disciplina.
//
// Uso:
//   node scripts/import_simulados.mjs                 (simulação)
//   node scripts/import_simulados.mjs --apply
//   node scripts/import_simulados.mjs --only=Biologia (só uma)
// =====================================================

import "dotenv/config";
import fs from "fs";
import path from "path";

import {
    sequelize,
    Exam,
    ExamDocument,
    Question,
    QuestionOption,
    ExamQuestion
} from "../src/models/index.js";

import ExamService from "../src/services/examService.js";

const require = (await import("module")).createRequire(import.meta.url);
const { pathToFileURL } = await import("url");

const pdfjsLib = await import(
    pathToFileURL(
        require.resolve("pdfjs-dist/legacy/build/pdf.mjs", {
            paths: [path.join(process.cwd(), "..", "frontend")]
        })
    ).href
);

console.warn = () => {};

const BACKEND = process.cwd();
const UPLOADS = "src/uploads/exams";

const APPLY = process.argv.includes("--apply");
const ONLY = (process.argv.find((item) => item.startsWith("--only=")) || "")
    .replace("--only=", "");

const SIMULADOS = [
    {
        subjectId: 33,
        subjectName: "Biologia",
        familyPrefix: "Biologia",
        directory: String.raw`D:\Admissao MZ\Exames Uploads 29-10-2026\SIMULACAO BIOLOGIA\SIMULACAO BIOLOGIA`,
        pattern: /Biologia_Simulado_(\d+)\.pdf$/i
    },
    {
        subjectId: 1,
        subjectName: "Matemática",
        familyPrefix: "Matemática",
        directory: String.raw`D:\Admissao MZ\Exames Uploads 29-10-2026\SIMULACAO MATEMATICA\SIMULACAO MATEMATICA`,
        pattern: /Matematica_Simulado_(\d+)\.pdf$/i
    },
    {
        subjectId: 2,
        subjectName: "Física",
        familyPrefix: "Física",
        directory: String.raw`D:\Admissao MZ\Exames Uploads 29-10-2026\SIMULACAO MATEMATICA\SIMULACAO MATEMATICA`,
        pattern: /Fisica_Simulado_(\d+)\.pdf$/i
    }
];

const normalize = (value) => String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const tokenSet = (value) =>
    new Set(normalize(value).split(" ").filter((token) => token.length > 3));

const dice = (a, b) => {
    if (!a.size || !b.size) return 0;
    let shared = 0;
    for (const token of a) if (b.has(token)) shared += 1;
    return (2 * shared) / (a.size + b.size);
};

const pad = (value) => String(value).padStart(2, "0");


// =====================================================
// ANEXO DE PROVENIÊNCIA
// =====================================================

const parseAnnex = async (file) => {
    const bytes = new Uint8Array(fs.readFileSync(file));
    const document = await pdfjsLib.getDocument({ data: bytes }).promise;
    const page = await document.getPage(document.numPages);
    const viewport = page.getViewport({ scale: 1 });
    const content = await page.getTextContent();

    const items = content.items
        .map((item) => {
            const transform = pdfjsLib.Util.transform(
                viewport.transform,
                item.transform
            );

            return {
                text: String(item.str || "").trim(),
                x: transform[4],
                y: transform[5]
            };
        })
        .filter((item) => item.text);

    const rows = new Map();

    for (const item of items) {
        const key = Math.round(item.y / 4) * 4;

        if (!rows.has(key)) rows.set(key, []);
        rows.get(key).push(item);
    }

    const result = [];

    for (const [, row] of [...rows.entries()].sort((a, b) => b[0] - a[0])) {
        const halves = [
            row.filter((item) => item.x < 300),
            row.filter((item) => item.x >= 300)
        ];

        for (const half of halves) {
            const text = half
                .sort((a, b) => a.x - b.x)
                .map((item) => item.text)
                .join(" ")
                .replace(/\s+/g, " ")
                .trim();

            const match = text.match(
                /^(\d{1,2}) (\d{4})\s*(I{1,3})? (\d{1,3}) (\d{1,2}) (\d)$/
            );

            if (!match) continue;

            const number = Number(match[1]);

            if (number < 1 || number > 40) continue;
            if (result.some((item) => item.number === number)) continue;

            result.push({
                number,
                year: Number(match[2]),
                variant: match[3] || null,
                original: Number(match[4]),
                options: Number(match[6])
            });
        }
    }

    await document.destroy();

    return result.sort((a, b) => a.number - b.number);
};


// =====================================================
// FONTES UEM JÁ NA BASE
// =====================================================

const loadSources = async (familyPrefix) => {
    const [rows] = await sequelize.query(
        `SELECT e.id AS exam_id, e.year, e.title, x.question_number,
                q.id AS question_id, q.topic_id, q.statement, q.difficulty,
                q.explanation
         FROM exam_questions x
         JOIN questions q ON q.id = x.question_id
         JOIN exams e ON e.id = x.exam_id
         JOIN subjects s ON s.id = e.subject_id
         WHERE e.university_id = 1
           AND e.exam_type = 'admission'
           AND s.name LIKE '${familyPrefix}%'
           AND q.statement IS NOT NULL
           AND CHAR_LENGTH(q.statement) >= 20`
    );

    const [options] = await sequelize.query(
        `SELECT o.question_id, o.option_letter, o.option_text, o.is_correct
         FROM question_options o
         JOIN exam_questions x ON x.question_id = o.question_id
         JOIN exams e ON e.id = x.exam_id
         JOIN subjects s ON s.id = e.subject_id
         WHERE e.university_id = 1
           AND e.exam_type = 'admission'
           AND s.name LIKE '${familyPrefix}%'
         ORDER BY o.question_id, o.option_letter`
    );

    const optionsByQuestion = new Map();

    for (const option of options) {
        if (!optionsByQuestion.has(option.question_id)) {
            optionsByQuestion.set(option.question_id, []);
        }

        optionsByQuestion.get(option.question_id).push(option);
    }

    return rows.map((row) => {
        const questionOptions = optionsByQuestion.get(row.question_id) || [];
        const key = questionOptions.find((option) => option.is_correct === 1);

        return {
            ...row,
            options: questionOptions,
            key: key ? key.option_letter : null,
            tokens: tokenSet(row.statement)
        };
    });
};

const variantOf = (title) => {
    const match = String(title).match(/\b(I{1,3})\s+\d{4}/);
    return match ? match[1] : null;
};

const yearOf = (title) => {
    const match = String(title).match(/(\d{4})/);
    return match ? Number(match[1]) : null;
};

const findExam = (sources, year, variant) => {
    const exams = new Map();

    for (const source of sources) {
        if (!exams.has(source.exam_id)) {
            exams.set(source.exam_id, {
                id: source.exam_id,
                year: yearOf(source.title),
                variant: variantOf(source.title),
                title: source.title
            });
        }
    }

    const candidates = [...exams.values()].filter(
        (exam) => exam.year === year
    );

    if (!candidates.length) return null;

    if (variant) {
        return candidates.find((exam) => exam.variant === variant) || null;
    }

    return candidates.find((exam) => !exam.variant) || candidates[0];
};

const byExamNumber = (sources) => {
    const map = new Map();

    for (const source of sources) {
        map.set(`${source.exam_id}:${source.question_number}`, source);
    }

    return map;
};


// =====================================================
// PLANO
// =====================================================

const plans = [];

for (const config of SIMULADOS) {
    if (ONLY && normalize(config.subjectName) !== normalize(ONLY)) continue;

    if (!fs.existsSync(config.directory)) {
        console.log(`sem pasta: ${config.directory}`);
        continue;
    }

    const files = fs.readdirSync(config.directory)
        .filter((name) => config.pattern.test(name))
        .sort();

    console.log(`\n=== ${config.subjectName}: ${files.length} caderno(s)`);

    const sources = await loadSources(config.familyPrefix);
    const index = byExamNumber(sources);

    // Pool de substituição: só questões com gabarito.
    const pool = sources
        .filter((source) => source.key && source.options.length >= 4)
        .sort((a, b) => b.year - a.year || a.question_id - b.question_id);

    for (const name of files) {
        const number = Number(name.match(config.pattern)[1]);
        const file = path.join(config.directory, name);
        const rows = await parseAnnex(file);

        const picks = [];
        const problems = [];
        const usedIds = new Set();
        const usedStatements = new Set();

        for (const row of rows) {
            const exam = findExam(sources, row.year, row.variant);

            // A numeração do caderno pode seguir a folha
            // completa (41–80 na segunda metade) ou a
            // numeração do exame na base.
            const candidates = exam
                ? [0, 40].map((offset) => index.get(
                    `${exam.id}:${row.original - offset}`
                )).filter(Boolean)
                : [];

            const direct = candidates.find(
                (source) => source.options.length >= 4
            );

            let chosen = null;
            let replaced = false;

            if (direct && direct.key && !usedIds.has(direct.question_id)) {
                chosen = direct;
            } else if (direct && !direct.key) {
                // A questão existe mas não tem resposta na base:
                // procura-se a mesma pergunta corrigida noutro exame.
                const match = pool
                    .filter((source) => !usedIds.has(source.question_id))
                    .map((source) => ({
                        source,
                        score: dice(source.tokens, direct.tokens)
                    }))
                    .sort((a, b) => b.score - a.score)[0];

                if (match && match.score >= 0.75) chosen = match.source;
            }

            if (!chosen) {
                const statementKey = direct
                    ? normalize(direct.statement).slice(0, 120)
                    : null;

                const replacement = pool
                    .filter((source) => !usedIds.has(source.question_id))
                    .filter((source) => !usedStatements.has(
                        normalize(source.statement).slice(0, 120)
                    ))
                    .filter((source) => !statementKey || normalize(source.statement).slice(0, 120) !== statementKey)
                    .sort((a, b) => {
                        const distanceA = Math.abs(Number(a.year) - row.year);
                        const distanceB = Math.abs(Number(b.year) - row.year);
                        if (distanceA !== distanceB) return distanceA - distanceB;
                        const optionsA = Math.abs(a.options.length - row.options);
                        const optionsB = Math.abs(b.options.length - row.options);
                        if (optionsA !== optionsB) return optionsA - optionsB;
                        return a.question_id - b.question_id;
                    })[0];

                if (!replacement) {
                    problems.push({
                        number: row.number,
                        reason: `${row.year}${row.variant ? " " + row.variant : ""} Q${row.original} sem substituição`
                    });
                    continue;
                }

                chosen = replacement;
                replaced = true;
            }

            usedIds.add(chosen.question_id);
            usedStatements.add(normalize(chosen.statement).slice(0, 120));

            picks.push({
                number: row.number,
                source: chosen,
                replaced,
                origin: `${row.year}${row.variant ? " " + row.variant : ""} Q${row.original}`
            });
        }

        plans.push({
            config,
            name,
            number,
            file,
            rows,
            picks,
            problems
        });

        console.log(
            `  #${pad(number)} ${picks.length}/${rows.length} questões` +
            (picks.filter((pick) => pick.replaced).length
                ? ` · ${picks.filter((pick) => pick.replaced).length} substituída(s)`
                : "") +
            (problems.length ? ` · ${problems.length} em falta` : "")
        );
    }
}


// =====================================================
// APLICAÇÃO
// =====================================================

if (!APPLY) {
    console.log("\nMODO: simulação (use --apply para gravar)");
    await sequelize.close();
    process.exit(0);
}

const slugify = (value) => normalize(value).replace(/\s+/g, "-");
const created = [];

for (const plan of plans) {
    const title = `Simulado AdmissaoMZ — ${plan.config.subjectName} ${pad(plan.number)}`;

    if (plan.picks.length !== plan.rows.length) {
        console.log(`#${pad(plan.number)} ignorado: faltam questões`);
        continue;
    }

    let exam = await Exam.findOne({ where: { title } });

    if (!exam) {
        exam = await Exam.create({
            university_id: 1,
            subject_id: plan.config.subjectId,
            title,
            year: 2026,
            exam_type: "mock",
            duration_minutes: 90,
            total_marks: plan.picks.length,
            total_questions: plan.picks.length,
            status: "review",
            description: `Disciplina: ${plan.config.subjectName}`
        });
    }

    const existing = await ExamQuestion.count({ where: { exam_id: exam.id } });

    if (!existing) {
        for (const pick of [...plan.picks].sort((a, b) => a.number - b.number)) {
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
                    is_correct: option.option_letter === pick.source.key ? 1 : 0
                });
            }

            await ExamQuestion.create({
                exam_id: exam.id,
                question_id: question.id,
                question_number: pick.number,
                marks: 1
            });
        }
    }

    const document = await ExamDocument.findOne({
        where: { exam_id: exam.id, document_type: "exam" }
    });

    if (!document) {
        fs.mkdirSync(UPLOADS, { recursive: true });

        const fileName = `${Date.now()}-${slugify(title)}.pdf`;
        const target = path.join(UPLOADS, fileName);

        fs.copyFileSync(plan.file, target);

        const pages = Number(
            (await pdfjsLib.getDocument({
                data: new Uint8Array(fs.readFileSync(target))
            }).promise).numPages
        );

        await ExamDocument.create({
            exam_id: exam.id,
            file_name: fileName,
            original_name: plan.name,
            file_path: target.replace(/\\/g, "/"),
            file_type: "application/pdf",
            file_size: fs.statSync(target).size,
            pages,
            status: "processed",
            document_type: "exam"
        });
    }

    await exam.update({
        total_questions: plan.picks.length,
        total_marks: plan.picks.length,
        duration_minutes: 90
    });

    const published = await ExamService.publish(exam.id);

    created.push({
        id: exam.id,
        title,
        questions: plan.picks.length,
        status: published.status
    });

    console.log(`#${pad(plan.number)} ${title}: ${plan.picks.length} questões — ${published.status}`);
}

fs.mkdirSync(".scratch/simulados", { recursive: true });
fs.writeFileSync(
    ".scratch/simulados/created.json",
    JSON.stringify(created, null, 2)
);

console.log(`\ncriados/publicados: ${created.length}/${plans.length}`);
await sequelize.close();
