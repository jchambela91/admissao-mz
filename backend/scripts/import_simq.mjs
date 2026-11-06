// =====================================================
// SIMULADOS AdmissaoMZ DE QUÍMICA (UEM)
//
// Os 20 PDF vivem em "QUIMICA (1)\QUIMICA" e trazem as
// questões como imagens (o texto do PDF só tem a
// numeração). O anexo de cada um, porém, indica a
// origem exacta de cada questão:
//
//   Nova n.º | Ano/prova | Original | Pág. PDF | Opções
//
// Este script lê esse anexo (parse_simq_provenance.py)
// e reconstrói cada simulado a partir das questões UEM
// de Química que já estão na base, com o gabarito.
// Alguns exames têm a numeração da base deslocada em
// relação ao caderno (2023 II, 2024 II, 2025 I), por
// isso o deslocamento é calculado por exame.
//
// Uso:
//   node scripts/import_simq.mjs            (dry-run)
//   node scripts/import_simq.mjs --apply
// =====================================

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

const APPLY = process.argv.includes("--apply");
const PROVENANCE = ".scratch/simq/provenance.json";
const REPORT = ".scratch/simq/report.json";
const UPLOADS = "src/uploads/exams";
const SUBJECT = 34; // Química

const normalize = (value) => String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();


// -----------------------------------------------------
// FONTES: EXAMES UEM DE QUÍMICA
// -----------------------------------------------------

const [exams] = await sequelize.query(`
SELECT e.id, e.year, e.title
FROM exams e
JOIN subjects s ON s.id = e.subject_id
WHERE e.university_id = 1
  AND e.exam_type = 'admission'
  AND s.name LIKE 'Qu%mica%'`);

const examTitle = new Map(exams.map((exam) => [exam.id, normalize(exam.title)]));

function findSourceExam(year, variant) {
    const candidates = exams.filter((exam) => Number(exam.year) === Number(year));
    if (!candidates.length) return null;

    const wanted = variant
        ? `quimica ${variant.toLowerCase()} ${year}`
        : `quimica ${year}`;

    return candidates.find((exam) => examTitle.get(exam.id).endsWith(wanted)) || null;
}

const [questionRows] = await sequelize.query(`
SELECT x.exam_id, x.question_number, q.id AS question_id, q.topic_id,
       q.statement, q.difficulty, q.explanation
FROM exam_questions x
JOIN questions q ON q.id = x.question_id
JOIN exams e ON e.id = x.exam_id
JOIN subjects s ON s.id = e.subject_id
WHERE e.university_id = 1
  AND e.exam_type = 'admission'
  AND s.name LIKE 'Qu%mica%'`);

const [optionRows] = await sequelize.query(`
SELECT o.question_id, o.option_letter, o.option_text, o.is_correct
FROM question_options o
JOIN exam_questions x ON x.question_id = o.question_id
JOIN exams e ON e.id = x.exam_id
JOIN subjects s ON s.id = e.subject_id
WHERE e.university_id = 1
  AND e.exam_type = 'admission'
  AND s.name LIKE 'Qu%mica%'
ORDER BY o.option_letter`);

const optionsByQuestion = new Map();
for (const option of optionRows) {
    if (!optionsByQuestion.has(option.question_id)) optionsByQuestion.set(option.question_id, []);
    optionsByQuestion.get(option.question_id).push(option);
}

const buildSource = (row) => {
    const options = optionsByQuestion.get(row.question_id) || [];
    const keys = options.filter((option) => Number(option.is_correct) === 1);
    const statement = String(row.statement || "").trim();

    return {
        exam: Number(row.exam_id),
        number: Number(row.question_number),
        questionId: row.question_id,
        topicId: row.topic_id,
        statement,
        difficulty: row.difficulty,
        explanation: row.explanation,
        options,
        key: keys.length === 1 ? keys[0].option_letter : null,
        optionTextKey: options.map((option) => normalize(option.option_text)).sort().join("|")
    };
};

const sources = questionRows.map(buildSource);

const tokenSet = (value) => new Set(
    normalize(value).split(" ").filter((word) => word.length >= 4)
);

const dice = (a, b) => {
    if (!a.size || !b.size) return 0;
    let hit = 0;
    for (const token of a) if (b.has(token)) hit++;
    return (2 * hit) / (a.size + b.size);
};

// As mesmas perguntas repetem-se de ano para ano. Uma
// questão sem gabarito na base pode ser respondida por
// outra cópia da mesma pergunta já corrigida noutro exame.
const keyedSources = sources
    .filter((source) => source.key && source.statement.length >= 20)
    .map((source) => ({ ...source, tokens: tokenSet(source.statement) }));

const examYear = new Map(exams.map((exam) => [Number(exam.id), Number(exam.year)]));

// reserva de substituição: questões UEM já respondidas
const pool = keyedSources
    .filter((source) => source.options.length >= 4)
    .map((source) => ({ ...source, year: examYear.get(Number(source.exam)) }));

/**
 * A chave recuperada é convertida para a letra da questão
 * de origem pela posição do texto da alternativa certa.
 */
function recoverKey(source) {
    if (source.key) return source.key;
    if (source.statement.length < 20) return null;

    const tokens = tokenSet(source.statement);
    const needed = Math.min(3, source.options.length);

    const candidates = keyedSources
        .map((candidate) => ({ candidate, score: dice(tokens, candidate.tokens) }))
        .filter((entry) => entry.score >= 0.85)
        .sort((a, b) => b.score - a.score);

    for (const { candidate } of candidates) {
        // a pergunta é a mesma só se as alternativas coincidem
        const shared = candidate.options.filter((option) =>
            source.options.some(
                (own) => normalize(own.option_text) === normalize(option.option_text)
            )
        );
        if (shared.length < needed) continue;

        const correct = candidate.options.find(
            (option) => option.option_letter === candidate.key
        );
        if (!correct) continue;

        const match = source.options.find(
            (option) => normalize(option.option_text) === normalize(correct.option_text)
        );
        if (match) return match.option_letter;
    }

    return null;
}

// -----------------------------------------------------
// OCR DOS RECORTES (para as questões que o anexo não
// resolve: gabarito em falta ou numeração inexistente)
// -----------------------------------------------------

const CROPS = ".scratch/simq/crops.json";
const crops = fs.existsSync(CROPS)
    ? JSON.parse(fs.readFileSync(CROPS, "utf8"))
    : {};

const searchable = sources
    .filter((source) => source.key && source.statement.length >= 20 && source.options.length >= 4)
    .map((source) => ({ ...source, tokens: tokenSet(source.statement) }));

/** Procura no texto lido a mesma pergunta noutro exame respondido. */
function matchFromOcr(ocrText, pdfOptions) {
    if (!ocrText || ocrText.trim().length < 40) return null;
    const tokens = tokenSet(ocrText);
    if (tokens.size < 6) return null;

    const ranked = searchable
        .filter((candidate) => candidate.options.length >= 4)
        .map((candidate) => ({
            candidate,
            score: dice(candidate.tokens, tokens)
                + (candidate.options.length === pdfOptions ? 0.05 : 0)
        }))
        .sort((a, b) => b.score - a.score);

    const best = ranked[0];
    const second = ranked[1];

    if (!best || best.score < 0.6) return null;
    if (second && best.score - second.score < 0.04 && best.score < 0.8) return null;

    return { source: best.candidate, score: Number(best.score.toFixed(2)) };
}

// -----------------------------------------------------
// PROVENIÊNCIA
// -----------------------------------------------------

if (!fs.existsSync(PROVENANCE)) {
    console.error(`Falta ${PROVENANCE} — corra scripts/parse_simq_provenance.py`);
    process.exit(1);
}

const provenance = JSON.parse(fs.readFileSync(PROVENANCE, "utf8"));

const sims = Object.entries(provenance)
    .map(([slug, data]) => ({
        slug,
        ...data,
        number: Number((data.name.match(/_Simulado_(\d+)\.pdf$/i) || [])[1] || 0)
    }))
    .sort((a, b) => a.number - b.number);

// (exam_id, número) -> questão
const byNumber = new Map();
for (const source of sources) {
    byNumber.set(`${source.exam}:${source.number}`, source);
}

// -----------------------------------------------------
// DESLOCAMENTO DA NUMERAÇÃO POR EXAME
// -----------------------------------------------------

const examRefs = new Map();
for (const sim of sims) {
    for (const row of sim.rows) {
        const exam = findSourceExam(row.year, row.variant);
        if (!exam) continue;
        if (!examRefs.has(exam.id)) examRefs.set(exam.id, new Set());
        examRefs.get(exam.id).add(row.original);
    }
}

const OFFSET_CANDIDATES = [0, 40];
const offsets = new Map();

for (const [examId, refs] of examRefs) {
    let best = { offset: 0, score: -1 };

    // O caderno numera as questões do ficheiro PDF completo;
    // alguns exames da base começam em 1, outros repetem a
    // numeração a partir de 41 (ver scripts/verify_simq.mjs).
    for (const offset of OFFSET_CANDIDATES) {
        let score = 0;
        for (const original of refs) {
            const source = byNumber.get(`${examId}:${original - offset}`);
            if (source && source.statement.length >= 20 && source.key) score += 2;
            else if (source && source.statement.length >= 20) score += 1;
        }
        if (score > best.score) best = { offset, score };
    }

    offsets.set(examId, best.offset);
}

console.log(
    "deslocamentos: " +
    [...offsets.entries()]
        .filter(([, offset]) => offset !== 0)
        .map(([id, offset]) => `#${id}+${offset}`)
        .join(" ") || "deslocamentos: nenhum"
);

// -----------------------------------------------------
// PLANO
// -----------------------------------------------------

const plan = [];

for (const sim of sims) {
    const picks = [];
    const problems = [];
    const label = String(sim.number).padStart(2, "0");
    const ocr = crops[label]?.crops || {};
    const pickedStatements = new Set();

    for (const row of sim.rows) {
        const exam = findSourceExam(row.year, row.variant);
        const offset = exam ? (offsets.get(exam.id) || 0) : 0;
        const source = exam
            ? byNumber.get(`${exam.id}:${row.original - offset}`)
            : null;

        const usable = source
            && source.statement.length >= 20
            && source.options.length >= 4;

        let key = usable ? recoverKey(source) : null;
        let chosen = usable ? source : null;
        let viaOcr = null;

        // 1. a questão do anexo serve, com gabarito
        // 2. o anexo indica uma questão sem gabarito (ou
        //    inexistente): procura-se a mesma pergunta
        //    noutro exame já respondido, usando o texto lido
        //    do recorte
        if (!chosen || !key) {
            const matched = matchFromOcr(ocr[String(row.number)], row.options);
            if (matched) {
                chosen = matched.source;
                key = matched.source.key;
                viaOcr = matched.score;
            }
        }

        if (!chosen) {
            problems.push({
                number: row.number,
                reason: `Q${row.original} de ${exam ? exam.title : `${row.year} ${row.variant}`} inexistente`,
                missing: true
            });
            continue;
        }

        if (!key) {
            problems.push({
                number: row.number,
                reason: `Q${row.original - offset} de ${exam ? exam.title : row.year} sem gabarito`,
                missingKey: true
            });
            continue;
        }

        // a mesma pergunta pode aparecer duas vezes no
        // caderno quando vem de provas que a repetem
        const statementKey = normalize(chosen.statement).slice(0, 120);
        if (pickedStatements.has(statementKey)) {
            problems.push({
                number: row.number,
                reason: `Q${row.original} de ${exam ? exam.title : row.year} repetida`,
                duplicate: true
            });
            continue;
        }

        pickedStatements.add(statementKey);

        picks.push({
            number: row.number,
            source: chosen,
            key,
            viaOcr,
            exam: chosen.exam,
            year: row.year,
            original: row.original,
            pdfOptions: row.options
        });
    }

    // Questões cujo gabarito não existe na base (o exame
    // de 2016, por exemplo, não tem nenhuma resposta) recebem
    // outra questão UEM já corrigida, do mesmo ano quando
    // possível, para o simulado ficar com 40 questões
    // respondíveis.
    const used = new Set(picks.map((pick) => pick.source.questionId));
    const usedStatements = new Set(
        picks.map((pick) => normalize(pick.source.statement).slice(0, 120))
    );
    const reordered = { sim, picks: [], problems: [], substitutions: [] };

    const pickedByNumber = new Map(picks.map((pick) => [pick.number, pick]));

    for (const row of sim.rows) {
        const pick = pickedByNumber.get(row.number);
        if (pick) {
            reordered.picks.push(pick);
            continue;
        }

        const problem = problems.find((item) => item.number === row.number);

        const replacement = pool
            .filter((candidate) => !used.has(candidate.questionId))
            .filter((candidate) => candidate.options.length >= 4)
            .filter((candidate) => !usedStatements.has(
                normalize(candidate.statement).slice(0, 120)
            ))
            .sort((a, b) => {
                // ano próximo da questão em falta, mesmo número
                // de alternativas, e depois a mais antiga
                const distanceA = Math.abs(Number(a.year) - Number(row.year));
                const distanceB = Math.abs(Number(b.year) - Number(row.year));
                if (distanceA !== distanceB) return distanceA - distanceB;
                const optionsA = Math.abs(a.options.length - row.options);
                const optionsB = Math.abs(b.options.length - row.options);
                if (optionsA !== optionsB) return optionsA - optionsB;
                return a.questionId - b.questionId;
            })[0];

        if (!replacement) {
            reordered.problems.push(problem || { number: row.number, reason: "sem substituição" });
            continue;
        }

        used.add(replacement.questionId);
        usedStatements.add(normalize(replacement.statement).slice(0, 120));
        reordered.picks.push({
            number: row.number,
            source: replacement,
            key: replacement.key,
            replacement: true,
            exam: replacement.exam,
            year: replacement.year,
            original: replacement.number,
            pdfOptions: row.options
        });
        reordered.substitutions.push({
            number: row.number,
            wanted: `${row.year}${row.variant ? " " + row.variant : ""} Q${row.original}`,
            used: `${replacement.year} Q${replacement.number}`,
            reason: problem?.reason || null
        });
    }

    plan.push(reordered);
}

const report = plan.map((item) => ({
    simulado: item.sim.number,
    file: item.sim.name,
    linhas: item.sim.rows.length,
    ligadas: item.picks.filter((pick) => !pick.replacement).length,
    substituidas: item.substitutions.length,
    problemas: item.problems,
    substituicoes: item.substitutions
}));

for (const item of report) {
    console.log(
        `#${String(item.simulado).padStart(2, "0")} ${item.ligadas}/${item.linhas} do anexo` +
        (item.substituidas ? ` | ${item.substituidas} substituída(s)` : "") +
        (item.problemas.length ? ` | ${item.problemas.length} em falta` : "")
    );
}

const totalPicks = report.reduce((sum, item) => sum + item.ligadas + item.substituidas, 0);
const totalRows = report.reduce((sum, item) => sum + item.linhas, 0);
const replacements = report.reduce((sum, item) => sum + item.substituidas, 0);
const unresolved = report.reduce((sum, item) => sum + item.problemas.length, 0);

console.log(
    `\ntotal: ${totalPicks}/${totalRows} questões | ${replacements} substituídas | ${unresolved} sem solução`
);

const duplicated = plan.filter((item) => {
    const keys = item.picks.map((pick) => normalize(pick.source.statement).slice(0, 120));
    return new Set(keys).size !== keys.length;
});

if (duplicated.length) {
    console.log(
        `atenção: ${duplicated.length} simulado(s) com questão repetida: ` +
        duplicated.map((item) => `#${String(item.sim.number).padStart(2, "0")}`).join(" ")
    );
}

fs.mkdirSync(path.dirname(REPORT), { recursive: true });
fs.writeFileSync(REPORT, JSON.stringify(report, null, 1));

if (!APPLY) {
    console.log("\nMODO: dry-run (use --apply)");
    await sequelize.close();
    process.exit(0);
}

// -----------------------------------------------------
// APLICAÇÃO
// -----------------------------------------------------

const pad = (number) => String(number).padStart(2, "0");
const slugify = (value) => normalize(value).replace(/\s+/g, "-");

const slugs = [...new Set(
    report.map((item) => `simulado-admissaomz-quimica-${pad(item.simulado)}`)
)];

const created = [];

for (const item of plan) {
    const number = item.sim.number;
    const title = `Simulado AdmissaoMZ — Química ${pad(number)}`;

    if (item.picks.length !== item.sim.rows.length) {
        console.log(`#${pad(number)} ignorado: ${item.problems.length} questão(ões) sem solução`);
        continue;
    }

    let exam = await Exam.findOne({ where: { title } });

    if (!exam) {
        exam = await Exam.create({
            university_id: 1,
            subject_id: SUBJECT,
            title,
            year: 2026,
            exam_type: "mock",
            duration_minutes: 90,
            total_marks: 40,
            total_questions: 40,
            status: "review",
            description: "Disciplina: Química"
        });
    }

    const existing = await ExamQuestion.count({ where: { exam_id: exam.id } });

    if (!existing) {
        const order = [...item.picks].sort((a, b) => a.number - b.number);

        for (const pick of order) {
            const question = await Question.create({
                topic_id: pick.source.topicId,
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
                    is_correct: String(option.option_letter) === String(pick.key) ? 1 : 0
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

    // PDF do caderno
    const document = await ExamDocument.findOne({
        where: { exam_id: exam.id, document_type: "exam" }
    });

    if (!document) {
        fs.mkdirSync(UPLOADS, { recursive: true });
        const fileName = `${Date.now()}-${slugify(title)}.pdf`;
        const target = path.join(UPLOADS, fileName);
        fs.copyFileSync(item.sim.file, target);

        const buffer = fs.readFileSync(target);

        await ExamDocument.create({
            exam_id: exam.id,
            file_name: fileName,
            original_name: item.sim.name,
            file_path: target.replace(/\\/g, "/"),
            file_type: "application/pdf",
            file_size: buffer.length,
            pages: item.sim.pages,
            status: "processed",
            document_type: "exam"
        });
    }

    await exam.update({
        total_questions: item.picks.length,
        total_marks: item.picks.length,
        duration_minutes: 90,
        status: exam.status === "published" ? "published" : "review"
    });

    const published = await ExamService.publish(exam.id);

    created.push({
        id: exam.id,
        title,
        questions: item.picks.length,
        status: published.status
    });

    console.log(`#${pad(number)} ${title}: ${item.picks.length} questões — ${published.status}`);
}

fs.writeFileSync(
    ".scratch/simq/created.json",
    JSON.stringify({ created, slugs }, null, 1)
);

console.log(`\ncriados/publicados: ${created.length}/${plan.length}`);
await sequelize.close();
