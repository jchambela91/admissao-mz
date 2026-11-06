// =====================================================
// ACADEMIA MILITAR — OCR + GABARITO + PUBLICAÇÃO
//
// Lê a pasta:
//   D:\Admissao MZ\TODOS EXAMES RETIFICADOS\EXAMES 04-11-2026
//
// Para cada exame da Academia Militar:
//   1. Encontra o PDF do enunciado e o caderno resolvido
//      (mesma disciplina + ano).
//   2. Aplica OCR ao enunciado (Tesseract, camada de
//      texto invisível) porque são digitalizações sem
//      texto seleccionável.
//   3. Extrai as questões do PDF já com OCR.
//   4. Aplica as respostas do caderno.
//   5. Aprova e publica o que ficou completo.
//
// Nunca inventa respostas: questões sem gabarito ficam
// pendentes e o exame fica em revisão, com o motivo.
//
// Uso:
//   node scripts/import_am_ocr.mjs            (simulação)
//   node scripts/import_am_ocr.mjs --apply
//   node scripts/import_am_ocr.mjs --apply --exam=701
//   node scripts/import_am_ocr.mjs --apply --force
// =====================================================

import "dotenv/config";

import fs from "fs";
import path from "path";
import { execFileSync } from "child_process";

import {
    Exam,
    ExamDocument,
    ExamExtractionJob,
    ExamQuestion,
    Subject,
    sequelize
} from "../src/models/index.js";

import ExamDocumentService from "../src/services/examDocumentService.js";
import ExamExtractionService from "../src/services/examExtractionService.js";
import ExamService from "../src/services/examService.js";
import PdfExtractionService from "../src/services/pdfExtractionService.js";
import { autoApproveExam } from "../src/services/bulkUploadService.js";

const APPLY = process.argv.includes("--apply");
const FORCE = process.argv.includes("--force");

const examArg = process.argv.find((item) => item.startsWith("--exam="));
const ONLY = examArg ? Number(examArg.split("=")[1]) : null;

const FOLDER =
    process.env.AM_FOLDER ||
    "D:/Admissao MZ/TODOS EXAMES RETIFICADOS/EXAMES 04-11-2026";

// Enunciados da Academia que não estão na pasta principal
// (Física 2015, 2016, 2019, 2020, 2021, 2025, 2026).
const EXTRA_FOLDERS = [
    "D:/Admissao MZ/TODOS EXAMES RETIFICADOS/Exames/UPLOAD_2. 23.10.2026/ACADEMIA MILITAR"
];

const OCR_ROOT = path.resolve(".scratch/am-ocr");
const UPLOADS = path.resolve("src/uploads/exams");
const PYTHON = path.resolve(".venv-ocr/Scripts/python.exe");

const AM = 8;
const WAIT_TIMEOUT_MS = 180000;
const WAIT_INTERVAL_MS = 1200;


const norm = (value) =>
    String(value || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();


// "Ac_Militar_Matematica_2014_Normal_Enunciado.pdf"
//      -> { subject: "matematica", year: 2014 }
const metaFromName = (fileName) => {

    const name = norm(fileName);

    let subject = null;

    if (name.includes("matem")) subject = "matematica";
    else if (name.includes("portu") || name.includes("port.")) subject = "portugues";
    else if (name.includes("fisic")) subject = "fisica";
    else if (name.includes("hist")) subject = "historia";
    else if (name.includes("geogr")) subject = "geografia";
    else if (name.includes("desenh")) subject = "desenho";

    const yearMatch = name.match(/(20\d{2})/);
    const year = yearMatch ? Number(yearMatch[1]) : null;

    return { subject, year };
};


const walk = (dir, list = []) => {

    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {

        const full = path.join(dir, entry.name);

        if (entry.isDirectory()) {
            if (norm(entry.name).includes("ocr")) continue;
            walk(full, list);
        } else if (entry.name.toLowerCase().endsWith(".pdf")) {
            list.push(full);
        }

    }

    return list;

};


const buildIndex = () => {

    const roots = [
        FOLDER,
        ...EXTRA_FOLDERS.filter((dir) => fs.existsSync(dir))
    ];

    const files = roots.flatMap(
        (root) => walk(root).map((file) => ({ file, root }))
    );

    const enunciados = new Map(); // "matematica:2014" -> [file]
    const resolvidos = new Map();

    for (const { file, root } of files) {

        const base = path.basename(file);
        const meta = metaFromName(base);

        if (!meta.subject || !meta.year) continue;

        const key = `${meta.subject}:${meta.year}`;
        const rel = norm(path.relative(root, file));

        // Só cadernos da Academia Militar. Os resolvidos
        // da ACIPOL são de outra instituição e não podem
        // servir de gabarito a estes exames.
        const isAM = rel.includes("academiamilitar");

        if (rel.includes("resolvido")) {

            if (!isAM) continue;

            if (!resolvidos.has(key)) resolvidos.set(key, []);
            resolvidos.get(key).push(file);

        } else if (rel.includes("enunciado") || rel.includes("exame")) {

            if (rel.includes("edital") || rel.includes("folheto")) continue;
            if (rel.includes("acipol")) continue;

            if (!enunciados.has(key)) enunciados.set(key, []);
            enunciados.get(key).push(file);

        }

    }

    // Um ficheiro por (disciplina, ano): preferir o nome
    // "Enunciado" e, dentro disso, o maior ficheiro.
    const pick = (map) => {

        for (const [key, list] of map) {

            list.sort((a, b) => {
                const aEnun = norm(path.basename(a)).includes("enunciado") ? 0 : 1;
                const bEnun = norm(path.basename(b)).includes("enunciado") ? 0 : 1;

                if (aEnun !== bEnun) return aEnun - bEnun;

                return fs.statSync(b).size - fs.statSync(a).size;
            });

            map.set(key, list[0]);

        }

        return map;

    };

    return {
        enunciados: pick(enunciados),
        resolvidos: pick(resolvidos)
    };

};


const subjectKey = (name) => {

    const value = norm(name);

    if (value.includes("matem")) return "matematica";
    if (value.includes("portu")) return "portugues";
    if (value.includes("fisic")) return "fisica";
    if (value.includes("hist")) return "historia";
    if (value.includes("geogr")) return "geografia";
    if (value.includes("desenh")) return "desenho";

    return value;

};


const ocrFile = (source) => {

    const base = path.basename(source);

    // Reutiliza OCR já feito (o processo é lento).
    if (fs.existsSync(OCR_ROOT)) {

        for (const dir of fs.readdirSync(OCR_ROOT)) {

            if (!dir.startsWith("out-")) continue;

            const candidate = path.join(OCR_ROOT, dir, base);

            if (fs.existsSync(candidate)) return candidate;

        }

    }

    const workDir = fs.mkdtempSync(path.join(OCR_ROOT, "in-"));
    const outDir = fs.mkdtempSync(path.join(OCR_ROOT, "out-"));

    const copy = path.join(workDir, path.basename(source));
    fs.copyFileSync(source, copy);

    execFileSync(
        PYTHON,
        ["scripts/reocr_pdfs.py", workDir, outDir],
        { stdio: "ignore" }
    );

    const result = path.join(outDir, path.basename(source));

    if (!fs.existsSync(result)) {
        throw new Error("OCR não produziu ficheiro");
    }

    return result;

};


const storeInUploads = (file) => {

    const name = `${Date.now()}-${Math.round(Math.random() * 1e9)}.pdf`;
    const dest = path.join(UPLOADS, name);

    fs.copyFileSync(file, dest);

    return {
        path: dest,
        filename: name,
        originalname: path.basename(file),
        mimetype: "application/pdf",
        size: fs.statSync(dest).size
    };

};


const waitForJob = async (jobId) => {

    const startedAt = Date.now();

    while (Date.now() - startedAt < WAIT_TIMEOUT_MS) {

        const job = await ExamExtractionJob.findByPk(jobId);

        if (!job) throw new Error("job inexistente");

        if (job.status === "completed") return job;

        if (job.status === "failed") {
            throw new Error(job.error_message || "extracção falhou");
        }

        await new Promise((resolve) => setTimeout(resolve, WAIT_INTERVAL_MS));

    }

    throw new Error("extracção excedeu o tempo limite");

};


const run = async () => {

    fs.mkdirSync(OCR_ROOT, { recursive: true });
    fs.mkdirSync(UPLOADS, { recursive: true });

    const { enunciados, resolvidos } = buildIndex();

    const subjects = await Subject.findAll({ attributes: ["id", "name"] });
    const subjectNames = new Map(subjects.map((item) => [item.id, item.name]));

    const exams = await Exam.findAll({
        where: ONLY ? { id: ONLY } : { university_id: AM },
        order: [["id", "ASC"]]
    });

    const report = {
        modo: APPLY ? "GRAVADO" : "SIMULACAO",
        exames: exams.length,
        sem_enunciado: [],
        ocr_sem_questoes: [],
        publicados: [],
        em_revisao: [],
        falhas: [],
        pormenores: []
    };

    // Exames que existem na pasta (enunciado + gabarito)
    // mas ainda não têm registo na base de dados.
    if (!ONLY) {

        const existing = new Set(
            exams.map(
                (exam) =>
                    `${subjectKey(subjectNames.get(exam.subject_id) || "")}:${exam.year}`
            )
        );

        for (const [key, enunciado] of enunciados) {

            if (existing.has(key)) continue;
            if (!resolvidos.has(key)) continue;

            const year = Number(key.split(":")[1]);

            const target = key.split(":")[0];

            const subject =
                subjects.find((item) => norm(item.name) === target) ||
                subjects.find((item) => subjectKey(item.name) === target);

            if (!subject) continue;

            if (!APPLY) {
                report.pormenores.push({
                    acao: "criaria exame",
                    subject: subject.name,
                    year,
                    enunciado: path.basename(enunciado)
                });
                continue;
            }

            const created = await Exam.create({
                university_id: AM,
                subject_id: subject.id,
                year,
                exam_type: "admission",
                title:
                    `Exame de Admissão Academia Militar — ` +
                    `${subject.name} ${year}`,
                duration_minutes: 90,
                total_questions: 0,
                total_marks: 0,
                status: "draft"
            });

            exams.push(created);
            existing.add(key);

        }

    }

    for (const exam of exams) {

        if (exam.status === "published" && !FORCE) {
            report.pormenores.push({ id: exam.id, acao: "ignorado (já publicado)" });
            continue;
        }

        const subject = subjectKey(subjectNames.get(exam.subject_id) || "");
        const key = `${subject}:${exam.year}`;

        const enunciado = enunciados.get(key) || null;
        const resolvido = resolvidos.get(key) || null;

        if (!enunciado) {
            report.sem_enunciado.push({
                id: exam.id,
                subject,
                year: exam.year,
                motivo: "PDF do enunciado não encontrado na pasta"
            });
            continue;
        }

        if (!APPLY) {
            report.pormenores.push({
                id: exam.id,
                subject,
                year: exam.year,
                enunciado: path.basename(enunciado),
                resolvido: resolvido ? path.basename(resolvido) : null
            });
            continue;
        }

        try {

            // 1) OCR do enunciado
            const ocr = ocrFile(enunciado);

            const { text } = await PdfExtractionService.readPdf(ocr);
            const detected = PdfExtractionService.extractQuestions(text);

            if (!text.trim() || detected.length === 0) {
                report.ocr_sem_questoes.push({
                    id: exam.id,
                    subject,
                    year: exam.year,
                    chars: text.length
                });

                // O upload do enunciado pôs o exame em
                // "processing"; sem questões legíveis fica
                // em revisão, nunca preso.
                await exam.update({ status: "review" });

                continue;
            }

            // 2) Enunciado + gabarito como documentos do exame
            await ExamDocumentService.upload(
                exam.id,
                storeInUploads(ocr),
                "exam"
            );

            if (resolvido) {

                await ExamDocumentService.upload(
                    exam.id,
                    storeInUploads(resolvido),
                    "answer_key"
                );

            }

            // 3) Extração
            const stored = await ExamDocument.findOne({
                where: { exam_id: exam.id, document_type: "exam" },
                order: [["id", "DESC"]]
            });

            const job = await ExamExtractionService.start(exam.id, stored.id);
            const finished = await waitForJob(job.id);

            // 4) Aplicar respostas + aprovar
            const applied =
                await ExamExtractionService.applyAnswerKeyToExam(exam.id);

            const approved = await autoApproveExam(exam);

            // 5) Publicar
            let published = false;
            let motivo = null;

            try {
                await ExamService.publish(exam.id);
                published = true;
            } catch (error) {
                motivo = error.message;
                await exam.update({ status: "review" });
            }

            const total = await ExamQuestion.count({
                where: { exam_id: exam.id }
            });

            const detail = {
                id: exam.id,
                subject,
                year: exam.year,
                ocr_chars: text.length,
                extraidas: Number(finished.total_questions) || detected.length,
                respostas: applied,
                aprovadas: approved.approved,
                sem_gabarito: approved.noAnswer,
                questoes: total,
                publicado: published,
                motivo
            };

            report.pormenores.push(detail);

            if (published) report.publicados.push(exam.id);
            else report.em_revisao.push(exam.id);

            console.log(
                `${detail.publicado ? "PUBLICADO" : "REVISAO "} #${exam.id} ` +
                `${subject} ${exam.year}: ${detail.questoes} questões, ` +
                `${detail.respostas} respostas, ${detail.sem_gabarito} sem gabarito` +
                (detail.motivo ? ` (${detail.motivo})` : "")
            );

        } catch (error) {

            report.falhas.push({ id: exam.id, erro: error.message });

            console.error(`FALHA #${exam.id}: ${error.message}`);

            try {
                await exam.update({ status: "review" });
            } catch {
                /* nada a fazer */
            }

        }

    }

    console.log(JSON.stringify(report, null, 2));

};

run()
    .then(async () => {
        await sequelize.close();
        process.exit(0);
    })
    .catch(async (error) => {
        console.error("ERRO FATAL:", error.message);
        await sequelize.close();
        process.exit(1);
    });
