// =====================================================
// IMPORTAÇÃO — ACADEMIA MILITAR (pasta EXAMES 04-11-2026)
//
// 1. Cria/corrige um exame por enunciado com o título
//    "Exame de Admissão Academia Militar — <Disciplina> <Ano>".
// 2. Guarda o PDF do enunciado no exame e anexa o caderno
//    "Resolvido" como documento de respostas (answer_key),
//    material pago do painel "Exames Resolvidos".
// 3. Publica quando há gabarito:
//    - guia   -> Guião de Correção oficial da Academia;
//    - caderno-> correcção independente (autorizado pelo
//                utilizador), aplicada só às questões cuja
//                alternativa indicada existe no enunciado.
//
// Os enunciados digitalizados passam por OCR antes da
// extracção (pasta .tmp-ocr, ver OCR_DPI/OCR_CONF).
//
// Uso: node scripts/import_am_exams_04_11.mjs
// =====================================================

import "dotenv/config";
import fs from "fs";
import path from "path";

import {
    Exam,
    ExamDocument,
    ExamExtractionJob,
    ExtractedQuestion,
    ExtractedQuestionOption,
    Topic,
    Subject
} from "../src/models/index.js";

import PdfExtractionService from "../src/services/pdfExtractionService.js";
import ExtractedQuestionService from "../src/services/extractedQuestionService.js";
import ExamService from "../src/services/examService.js";

const ROOT = "D:\\Admissao MZ\\EXAMES 04-11-2026";
const ENUNCIADOS = path.join(ROOT, "exame de admisao da academia");
const UPLOADS = path.resolve("src/uploads/exams");
const AM = 8;

const RESOLVIDOS = {
    fisica2018: path.join(
        ROOT,
        "AdmissaoMZ_AcademiaMilitar_Fisica_Resolvida(6)",
        "Fisica",
        "AdmissaoMZ_AcademiaMilitar_Fisica_2018_Resolvido.pdf"
    ),
    fisica2014: path.join(
        ROOT,
        "AdmissaoMZ_AcademiaMilitar_Fisica_Resolvida(6)",
        "Fisica",
        "AdmissaoMZ_AcademiaMilitar_Fisica_2014_Resolvido.pdf"
    )
};

const GUIA_FISICA_2018 = path.join(
    ROOT,
    "Ac_Militar_Fisica_2018_Normal_Guia.pdf"
);

// Enunciado de Física 2014 com camada OCR (gerada por
// scripts/reocr_pdfs.py; ver comando no fim do ficheiro).
const OCR_FISICA_2014 = path.resolve(
    ".tmp-ocr/out/Exame Fisica 2014 AM.pdf"
);

const NOTA_CADERNO =
    "Respostas do caderno resolvido independente da Admissão MZ — " +
    "correcção comentada, não é a grelha oficial da Academia Militar. " +
    "As questões foram extraídas por OCR do enunciado digitalizado; " +
    "algumas respostas podem divergir do gabarito oficial.";

const NOTA_GUIA =
    "Gabarito oficial: Guião de Correção da Academia Militar.";

// Disciplinas: Matemática=1, Física=2, Português=4,
// História=32, Geografia=6
const EXAMS = [
    ...["2014", "2015", "2016", "2017", "2019", "2020", "2021", "2022", "2023", "2024", "2025"]
        .map((year) => ({
            subject_id: 1,
            year: Number(year),
            file: `Ac_Militar_Matematica_${year}_Normal_Enunciado.pdf`
        })),

    ...["2013", "2014", "2015", "2016", "2017", "2019", "2020", "2021", "2024", "2025", "2026"]
        .map((year) => ({
            subject_id: 4,
            year: Number(year),
            file: `Ac_Militar_Portugues_${year}_Normal_Enunciado.pdf`
        })),

    {
        subject_id: 2,
        year: 2014,
        file: "Exame Fisica 2014 AM.pdf",
        resolved: RESOLVIDOS.fisica2014,
        notebookKey: true,
        extractionSource: OCR_FISICA_2014,
        paperQuestions: 40,
        note:
            "As páginas do enunciado indicam 2013; o ficheiro é " +
            "identificado como 2014, tal como no caderno resolvido."
    },
    {
        subject_id: 2,
        year: 2018,
        file: "Exame de Fisica Variante B 2018 AM.pdf",
        variant: "B",
        resolved: RESOLVIDOS.fisica2018,
        guia: GUIA_FISICA_2018
    },

    {
        subject_id: 32,
        year: 2014,
        file: "Exame Historia 2014 AM.pdf"
    },
    {
        subject_id: 6,
        year: 2016,
        file: "Exame de Geografia 2016 AM.pdf"
    }
];

// Exigência mínima para publicar com correcção independente:
// um exame com poucas questões extraídas confunde o aluno.
const MIN_APPROVED_NOTEBOOK = 15;

const ensureDir = () => {
    if (!fs.existsSync(UPLOADS)) {
        fs.mkdirSync(UPLOADS, { recursive: true });
    }
};

const copyIntoUploads = (source) => {
    const destName = `${Date.now()}-${Math.round(Math.random() * 1e9)}.pdf`;
    const dest = path.join(UPLOADS, destName);

    fs.copyFileSync(source, dest);

    return dest;
};

const addDocument = async (exam, source, documentType, parsedAnswers = null) => {
    const dest = copyIntoUploads(source);
    const stat = fs.statSync(dest);

    let pages = null;

    try {
        pages = (await PdfExtractionService.readPdf(dest)).pages || null;
    } catch {
        pages = null;
    }

    return await ExamDocument.create({
        exam_id: exam.id,
        file_name: path.basename(dest),
        original_name: path.basename(source),
        file_path: dest,
        file_type: "application/pdf",
        file_size: stat.size,
        pages,
        document_type: documentType,
        parsed_answers: parsedAnswers ? JSON.stringify(parsedAnswers) : null,
        status: "uploaded"
    });
};

// =====================================================
// GABARITO OFICIAL — "1-C 2-D … D-10 … 13-A 14-D"
// =====================================================
const parseGuia = async (filePath) => {
    const { text } = await PdfExtractionService.readPdf(filePath);
    const answers = {};

    for (const [, number, letter] of text.matchAll(
        /(?<![\dA-Z])(\d{1,2})\s*[-–]\s*([A-E])(?![\dA-Z])/g
    )) {
        const key = Number(number);
        if (key >= 1 && key <= 100 && !(key in answers)) {
            answers[key] = letter.toUpperCase();
        }
    }

    for (const [, letter, number] of text.matchAll(
        /(?<![\dA-Z])([A-E])\s*[-–]\s*(\d{1,2})(?![\dA-Z])/g
    )) {
        const key = Number(number);
        if (key >= 1 && key <= 100 && !(key in answers)) {
            answers[key] = letter.toUpperCase();
        }
    }

    return answers;
};

// =====================================================
// CADERNO RESOLVIDO -> { "1": "B", … }
// Só aceita o formato "RESPOSTA | C - texto"; itens do
// tipo "Nenhuma opção exacta" ficam sem letra.
// =====================================================
const parseCadernoRespostas = (text) => {
    const answers = {};
    const parts = text.split(/Pergunta\s+(\d{1,3})/);

    for (let index = 1; index < parts.length; index += 2) {
        const number = Number(parts[index]);
        const body = parts[index + 1] || "";

        if (!(number >= 1 && number <= 100)) continue;

        const match = body.match(/RESPOSTA\s*[|\s]*([A-E])\s*[-–]/);

        if (match) {
            answers[number] = match[1].toUpperCase();
        }
    }

    return answers;
};

const readCaderno = async (filePath) => {
    const { text, pages } = await PdfExtractionService.readPdf(filePath);
    return { answers: parseCadernoRespostas(text), pages };
};

const ensureTopic = async (exam, subjectName) => {
    const variant = exam.title.match(/Variante\s+([A-D])/)?.[1];
    const name = `${subjectName} ${exam.year}${variant ? " " + variant : ""}`.trim();

    const slug = name
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");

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

const createExtractedQuestions = async (exam, document, questions, answers, topic) => {
    const existingJob = await ExamExtractionJob.findOne({
        where: { exam_document_id: document.id, status: "completed" }
    });

    if (existingJob) {
        return null;
    }

    const job = await ExamExtractionJob.create({
        exam_document_id: document.id,
        status: "completed",
        processed_pages: document.pages || 0,
        total_questions: questions.length,
        started_at: new Date(),
        completed_at: new Date()
    });

    for (const question of questions) {
        const extracted = await ExtractedQuestion.create({
            extraction_job_id: job.id,
            exam_id: exam.id,
            topic_id: topic.id,
            question_number: question.question_number,
            statement: question.statement,
            status: "pending"
        });

        await ExtractedQuestionOption.bulkCreate(
            question.options.map((option) => ({
                extracted_question_id: extracted.id,
                option_letter: option.option_letter,
                option_text: option.option_text,
                is_correct:
                    answers[question.question_number] === option.option_letter
            }))
        );
    }

    return job;
};

const approveAll = async (examId) => {
    const pending = await ExtractedQuestion.findAll({
        where: { exam_id: examId, status: "pending" },
        order: [["question_number", "ASC"]]
    });

    let approved = 0;
    const skipped = [];

    for (const question of pending) {
        try {
            await ExtractedQuestionService.approve(question.id);
            approved++;
        } catch (error) {
            skipped.push(`q${question.question_number}: ${error.message}`);
        }
    }

    return { approved, skipped, total: pending.length };
};

const publishExam = async (exam, config, subjectName) => {
    if (exam.status === "published") {
        return {
            already: true,
            questions: await Exam.count(),
            status: "published"
        };
    }

    let answers = null;
    let source = "guia";

    if (config.guia) {
        answers = await parseGuia(config.guia);
    } else if (config.notebookKey && config.resolved) {
        answers = (await readCaderno(config.resolved)).answers;
        source = "caderno";
    }

    if (!answers || !Object.keys(answers).length) {
        return { error: "gabarito ilegível" };
    }

    const extractPath =
        config.extractionSource && fs.existsSync(config.extractionSource)
            ? config.extractionSource
            : path.join(ENUNCIADOS, config.file);

    const { text } = await PdfExtractionService.readPdf(extractPath);
    const normalized = text.replace(
        /(^|[\s|])([A-E])\s*[:.]\s*/g,
        (match, prefix, letter) => `${prefix}${letter}. `
    );
    const questions = PdfExtractionService.extractQuestions(normalized);

    const examDocument = await ExamDocument.findOne({
        where: { exam_id: exam.id, document_type: "exam" },
        order: [["id", "DESC"]]
    });

    const topic = await ensureTopic(exam, subjectName);
    const job = await createExtractedQuestions(
        exam,
        examDocument,
        questions,
        answers,
        topic
    );

    const approval = await approveAll(exam.id);

    if (source === "caderno" && approval.approved < MIN_APPROVED_NOTEBOOK) {
        await exam.update({
            status: "draft",
            description:
                `Extracção incompleta: ${approval.approved}/${questions.length} ` +
                "questões aprovadas. " + NOTA_CADERNO
        });

        return {
            status: "draft",
            reason: `apenas ${approval.approved} questões aprovadas (mínimo ${MIN_APPROVED_NOTEBOOK})`,
            extracted: questions.length,
            approved: approval.approved,
            skipped: approval.skipped
        };
    }

    const paperQuestions = Number(config.paperQuestions) || 0;
    const partialNote =
        paperQuestions > 0 && approval.approved < paperQuestions
            ? ` O enunciado tem ${paperQuestions} questões; o OCR permitiu ` +
              `extrair e validar ${approval.approved}. Consulte o PDF do ` +
              "enunciado para as restantes."
            : "";

    await exam.update({
        description:
            (source === "guia" ? NOTA_GUIA : NOTA_CADERNO) +
            partialNote +
            (config.note ? " " + config.note : "")
    });

    const published = await ExamService.publish(exam.id);

    // O exame publicado passa a mostrar só as questões aprovadas.
    return {
        status: published.status,
        source,
        key_answers: Object.keys(answers).length,
        extracted: questions.length,
        approved: approval.approved,
        skipped: approval.skipped,
        job_id: job?.id ?? null
    };
};

const run = async () => {
    ensureDir();

    const subjects = await Subject.findAll({ attributes: ["id", "name"] });
    const subjectName = (id) =>
        subjects.find((subject) => subject.id === id)?.name || `Disciplina ${id}`;

    const summary = [];

    for (const config of EXAMS) {
        const source = path.join(ENUNCIADOS, config.file);
        const label = `${subjectName(config.subject_id)} ${config.year}`;

        if (!fs.existsSync(source)) {
            summary.push({ label, error: `enunciado em falta: ${config.file}` });
            continue;
        }

        const title =
            `Exame de Admissão Academia Militar — ${label}` +
            (config.variant ? ` (Variante ${config.variant})` : "");

        try {
            const [exam] = await Exam.findOrCreate({
                where: {
                    university_id: AM,
                    subject_id: config.subject_id,
                    year: config.year,
                    title
                },
                defaults: {
                    university_id: AM,
                    subject_id: config.subject_id,
                    title,
                    year: config.year,
                    exam_type: "admission",
                    status: "draft"
                }
            });

            let documents = await ExamDocument.findAll({
                where: { exam_id: exam.id }
            });

            if (!documents.some((doc) => doc.document_type === "exam")) {
                await addDocument(exam, source, "exam");
            }

            if (config.resolved && fs.existsSync(config.resolved)) {
                const notebook = await readCaderno(config.resolved);
                const answerKey = documents.find(
                    (doc) => doc.document_type === "answer_key"
                );

                if (answerKey) {
                    await answerKey.update({
                        parsed_answers: Object.keys(notebook.answers).length
                            ? JSON.stringify(notebook.answers)
                            : null,
                        pages: answerKey.pages || notebook.pages
                    });
                } else {
                    await addDocument(
                        exam,
                        config.resolved,
                        "answer_key",
                        Object.keys(notebook.answers).length
                            ? notebook.answers
                            : null
                    );
                }
            }

            const publication =
                config.guia || config.notebookKey
                    ? await publishExam(exam, config, subjectName(config.subject_id))
                    : null;

            const fresh = await Exam.findByPk(exam.id);

            summary.push({
                label,
                exam_id: exam.id,
                status: fresh.status,
                total_questions: fresh.total_questions,
                documents: await ExamDocument.count({ where: { exam_id: exam.id } }),
                publication
            });
        } catch (error) {
            summary.push({ label, error: error.message });
        }
    }

    console.log(JSON.stringify(summary, null, 2));

    const exams = await Exam.findAll({
        where: { university_id: AM },
        attributes: ["id", "status", "total_questions"]
    });

    console.log(
        `\nAM: ${exams.filter((exam) => exam.status === "published").length} publicado(s), ` +
        `${exams.filter((exam) => exam.status !== "published").length} por publicar, ` +
        `${await ExamDocument.count({
            where: { exam_id: exams.map((exam) => exam.id) }
        })} documentos.`
    );

    process.exit(0);
};

run().catch((error) => {
    console.error("FALHOU:", error);
    process.exit(1);
});
