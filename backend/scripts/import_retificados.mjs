// =====================================================
// IMPORTAÇÃO DEFINITIVA — RESPOSTAS UEM / UP
//
// Lê os cadernos "Correcao_Comentada" (modelo AdmissaoMZ)
// de:
//   D:\Admissao MZ\TODOS EXAMES RETIFICADOS\
//     Exames\EXAMES TODAS RESPOSTAS - UEM E UP\
//       UEM TODAS RESPOSTAS\   (universidade 1)
//       UP TODAS RESPOSTAS\    (universidade 6)
//
// Para cada caderno:
//   1. Lê as respostas "Questão N | Resposta: L".
//   2. Liga ao exame da mesma instituição, disciplina e ano.
//   3. Aplica a letra às questões extraídas (pendentes ou
//      rejeitadas com alternativas utilizáveis).
//   4. Aprova as questões e publica o exame.
//   5. Anexa o caderno como documento de respostas.
//
// Só aplica a resposta quando a letra existe nas opções.
// Nunca inventa alternativas nem respostas.
//
// Uso:
//   node scripts/import_retificados.mjs           (simulação)
//   node scripts/import_retificados.mjs --apply   (grava)
// =====================================================

import "dotenv/config";
import fs from "fs";
import path from "path";
import { Op } from "sequelize";

import {
    Exam,
    ExamDocument,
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

const BASE =
    "D:\\Admissao MZ\\TODOS EXAMES RETIFICADOS\\Exames\\" +
    "EXAMES TODAS RESPOSTAS - UEM E UP";

const FOLDERS = [
    { dir: "UEM TODAS RESPOSTAS", university_id: 1 },
    { dir: "UP TODAS RESPOSTAS", university_id: 6 }
];

const UPLOADS = path.resolve("src/uploads/exams");
const APPLY = process.argv.includes("--apply");
const MIN_APPROVED = 5;

const norm = (value) =>
    String(value || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();

const slugify = (value) =>
    norm(value).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

const tokensIgnored =
    /^(up|uem|12classe|classe|correcao|correccoes|comentada|comentadas|resolvido|resolvidos|final|vfinal)$/i;

// =====================================================
// NOME DO FICHEIRO -> instituição, disciplina, ano
// =====================================================

const parseFileName = (fileName, universityId) => {
    const name = fileName
        .replace(/\.pdf$/i, "")
        .replace(/^AdmissaoMZ_/i, "");

    const tokens = name.split(/[_\s]+/).filter(Boolean);
    const years = tokens
        .filter((token) => /^(19|20)\d{2}$/.test(token))
        .map(Number);

    const roman = tokens.find((token) => /^(IV|III|II|I)$/.test(token)) || null;

    const subject = tokens.find(
        (token) =>
            !/^(19|20)\d{2}$/.test(token) &&
            !/^(IV|III|II|I)$/.test(token) &&
            !tokensIgnored.test(token)
    );

    return { years, roman, subject, universityId, fileName };
};

// =====================================================
// TEXTO DO CADERNO -> { "1": "A", … }
// Formato: "Questão 3 | Resposta: C*"
// Só aceita uma letra; ambiguidades ficam de fora.
// =====================================================

const MIN_ANSWERS_PER_FILE = 5;

const parseAnswers = (text) => {
    const answers = {};

    const record = (number, letters) => {
        const unique = [...new Set(letters)];

        if (
            number >= 1 &&
            number <= 200 &&
            unique.length === 1 &&
            !(number in answers)
        ) {
            answers[number] = unique[0];
        }
    };

    // Formato A: "Questão 12 | Resposta: C"
    for (const match of text.matchAll(
        /Quest[ãa]o\s+(\d{1,3})\s*\|\s*Resposta:\s*([^\n]{0,40})/gi
    )) {
        record(Number(match[1]), match[2].match(/[A-E]/g) || []);
    }

    // Formato B: "Pergunta 12" … "RESPOSTA D — …"
    for (const match of text.matchAll(
        /(?:Pergunta|Quest[ãa]o|QUEST[ÃA]O|Item)\s*(\d{1,3})[\s\S]{0,400}?RESPOSTA\s*[:—–-]?\s*([A-E])(?![A-Za-zÀ-ÿ])/gi
    )) {
        record(Number(match[1]), [match[2].toUpperCase()]);
    }

    if (Object.keys(answers).length >= MIN_ANSWERS_PER_FILE) {
        return answers;
    }

    // Formato C: grelha "1 A 2 C 3 B …"
    for (const match of text.matchAll(
        /(?:^|[\s|(])(\d{1,3})\s*[.)\-–:]\s*([A-E])(?=[\s|,;)]|$)/gm
    )) {
        record(Number(match[1]), [match[2]]);
    }

    return answers;
};

// =====================================================
// DISCIPLINAS: "Português-III" -> base + variante
// =====================================================

const splitSubjectName = (name) => {
    const variant = name.match(/-(IV|III|II|I)$/)?.[1] || null;

    return {
        base: norm(variant ? name.slice(0, -(variant.length + 1)) : name),
        variant
    };
};

const ensureTopic = async (exam, subjectName) => {
    const name = `${subjectName} ${exam.year}`;
    const slug = slugify(name);

    const [topic] = await Topic.findOrCreate({
        where: { subject_id: exam.subject_id, slug },
        defaults: {
            subject_id: exam.subject_id,
            name,
            slug,
            status: true
        }
    });

    return topic;
};

// =====================================================
// DOCUMENTO DE RESPOSTAS
// =====================================================

const attachAnswerKey = async (exam, filePath, answers, pages) => {
    const existing = await ExamDocument.findOne({
        where: {
            exam_id: exam.id,
            document_type: "answer_key",
            original_name: path.basename(filePath)
        }
    });

    if (existing) {
        return existing;
    }

    if (!fs.existsSync(UPLOADS)) {
        fs.mkdirSync(UPLOADS, { recursive: true });
    }

    const destName = `${Date.now()}-${Math.round(Math.random() * 1e9)}.pdf`;
    const dest = path.join(UPLOADS, destName);

    fs.copyFileSync(filePath, dest);

    return await ExamDocument.create({
        exam_id: exam.id,
        file_name: destName,
        original_name: path.basename(filePath),
        file_path: dest,
        file_type: "application/pdf",
        file_size: fs.statSync(dest).size,
        pages: pages || null,
        document_type: "answer_key",
        parsed_answers: JSON.stringify(answers),
        status: "uploaded"
    });
};

// =====================================================
// APLICAR RESPOSTAS AO EXAME
// =====================================================

const applyToExam = async (exam, answers, subjectName) => {
    const questions = await ExtractedQuestion.findAll({
        where: {
            exam_id: exam.id,
            status: { [Op.in]: ["pending", "rejected"] }
        },
        include: [
            {
                model: ExtractedQuestionOption,
                as: "options"
            }
        ],
        order: [["question_number", "ASC"]]
    });

    const result = {
        applied: 0,
        approved: 0,
        reopened: 0,
        no_letter: 0,
        letter_missing: 0,
        too_few_options: 0,
        approve_errors: []
    };

    let topic = null;

    for (const question of questions) {
        const letter = answers[question.question_number];

        if (!letter) {
            result.no_letter++;
            continue;
        }

        const options = question.options || [];

        if (options.length < 2) {
            result.too_few_options++;
            continue;
        }

        const target = options.find(
            (option) =>
                String(option.option_letter || "").toUpperCase() === letter
        );

        if (!target) {
            result.letter_missing++;
            continue;
        }

        if (!APPLY) {
            result.applied++;
            continue;
        }

        for (const option of options) {
            await option.update({
                is_correct: option.id === target.id
            });
        }

        if (question.status === "rejected") {
            await question.update({ status: "pending" });
            result.reopened++;
        }

        if (!question.topic_id) {
            topic = topic || (await ensureTopic(exam, subjectName));
            await question.update({ topic_id: topic.id });
        }

        try {
            await ExtractedQuestionService.approve(question.id);
            result.approved++;
        } catch (error) {
            result.approve_errors.push(
                `q${question.question_number}: ${error.message}`
            );
        }

        result.applied++;
    }

    return result;
};

// =====================================================
// EXECUÇÃO
// =====================================================

const run = async () => {
    const subjects = await Subject.findAll({
        attributes: ["id", "name"]
    });

    const exams = await Exam.findAll({
        where: {
            university_id: { [Op.in]: [1, 6] },
            exam_type: "admission"
        },
        attributes: [
            "id",
            "university_id",
            "subject_id",
            "year",
            "status",
            "title",
            "total_questions",
            "total_marks"
        ]
    });

    const subjectById = new Map(
        subjects.map((subject) => [subject.id, subject.name])
    );

    const examIndex = exams.map((exam) => {
        const name = subjectById.get(exam.subject_id) || "";
        const { base, variant } = splitSubjectName(name);

        return {
            exam,
            subjectName: name,
            base,
            variant
        };
    });

    const report = {
        files: 0,
        matched: 0,
        unmatched: [],
        ambiguous: [],
        range_skipped: [],
        no_answers: [],
        exams_changed: [],
        published: 0,
        still_unpublished: []
    };

    for (const folder of FOLDERS) {
        const folderPath = path.join(BASE, folder.dir);

        if (!fs.existsSync(folderPath)) {
            report.unmatched.push({ folder: folder.dir, error: "pasta em falta" });
            continue;
        }

        const files = fs
            .readdirSync(folderPath)
            .filter((file) => file.toLowerCase().endsWith(".pdf"));

        for (const file of files) {
            report.files++;

            const parsed = parseFileName(file, folder.university_id);

            if (parsed.years.length > 1) {
                report.range_skipped.push(`${folder.dir}/${file}`);
                continue;
            }

            if (!parsed.years.length || !parsed.subject) {
                report.unmatched.push({ file, reason: "ano ou disciplina ilegível" });
                continue;
            }

            const year = parsed.years[0];
            const candidateFiles = report;

            const candidates = examIndex.filter(
                (entry) =>
                    entry.exam.university_id === folder.university_id &&
                    entry.exam.year === year &&
                    entry.base === norm(parsed.subject) &&
                    (!parsed.roman || entry.variant === parsed.roman)
            );

            if (candidates.length === 0) {
                candidateFiles.unmatched.push({
                    file: `${folder.dir}/${file}`,
                    reason: `sem exame ${folder.university_id}/${parsed.subject}/${year}`
                });
                continue;
            }

            if (candidates.length > 1) {
                candidateFiles.ambiguous.push(
                    `${folder.dir}/${file} -> ` +
                    candidates.map((entry) => entry.exam.id).join(", ")
                );
                continue;
            }

            const { exam, subjectName } = candidates[0];
            const filePath = path.join(folderPath, file);

            let text;
            let pages;

            try {
                ({ text, pages } = await PdfExtractionService.readPdf(filePath));
            } catch (error) {
                candidateFiles.unmatched.push({ file, reason: error.message });
                continue;
            }

            const answers = parseAnswers(text);

            if (!Object.keys(answers).length) {
                candidateFiles.no_answers.push(`${exam.id} ${file}`);
                continue;
            }

            report.matched++;

            const applied = await applyToExam(exam, answers, subjectName);

            if (APPLY) {
                const approvedCount = await ExamQuestion.count({
                    where: { exam_id: exam.id }
                });

                if (approvedCount > 0) {
                    await exam.update({
                        total_questions: approvedCount,
                        total_marks:
                            Number(exam.total_marks) > 0
                                ? exam.total_marks
                                : approvedCount,
                        duration_minutes:
                            Number(exam.duration_minutes) > 0
                                ? exam.duration_minutes
                                : 90
                    });

                    await attachAnswerKey(exam, filePath, answers, pages);

                    try {
                        await ExamService.publish(exam.id);
                        report.published++;
                    } catch (error) {
                        report.still_unpublished.push(
                            `${exam.id}: ${error.message}`
                        );
                    }
                } else {
                    report.still_unpublished.push(
                        `${exam.id}: sem questões aprovadas`
                    );
                }
            }

            report.exams_changed.push({
                exam_id: exam.id,
                title: exam.title,
                file,
                answers: Object.keys(answers).length,
                ...applied
            });
        }
    }

    // Integridade: publicado sem questões volta a revisão.
    if (APPLY) {
        const broken = await sequelize.query(
            `SELECT e.id FROM exams e
             LEFT JOIN exam_questions eq ON eq.exam_id = e.id
             WHERE e.status = 'published' AND e.exam_type = 'admission'
             GROUP BY e.id HAVING COUNT(eq.id) = 0`,
            { type: sequelize.QueryTypes.SELECT }
        );

        for (const row of broken) {
            await Exam.update({ status: "review" }, { where: { id: row.id } });
            report.still_unpublished.push(
                `${row.id}: publicado sem questões -> revisão`
            );
        }
    }

    console.log(JSON.stringify({
        modo: APPLY ? "GRAVADO" : "SIMULAÇÃO",
        ficheiros: report.files,
        ligados: report.matched,
        publicados: report.published,
        com_respostas_sem_exame: report.unmatched.length,
        ambiguos: report.ambiguous.length,
        intervalos_de_anos: report.range_skipped.length,
        cadernos_sem_respostas: report.no_answers.length,
        exames_tocados: report.exams_changed.length,
        por_publicar: report.still_unpublished.length
    }, null, 2));

    if (!APPLY) {
        console.log("\nAmostra do que seria aplicado:");
        console.log(JSON.stringify(report.exams_changed.slice(0, 12), null, 2));
    }

    if (report.ambiguous.length) {
        console.log("\nAmbíguos:");
        console.log(report.ambiguous.slice(0, 15).join("\n"));
    }

    if (report.unmatched.length) {
        console.log("\nSem exame correspondente (primeiros 20):");
        console.log(
            report.unmatched
                .slice(0, 20)
                .map((item) => `${item.file} — ${item.reason}`)
                .join("\n")
        );
    }

    if (report.range_skipped.length) {
        console.log("\nCadernos com intervalo de anos (precisam divisão manual):");
        console.log(report.range_skipped.join("\n"));
    }

    process.exit(0);
};

run().catch((error) => {
    console.error("FALHOU:", error);
    process.exit(1);
});
