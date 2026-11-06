// =====================================================
// IMPORTAÇÃO DOS ENUNCIADOS COM OCR — "Exames UP"
//
// Lê os PDFs gerados por scripts/ocr_up_folder.py
// (.scratch/up-ocr), volta a extrair as questões e só
// importa os exames que passam o mesmo controlo de
// qualidade da importação normal:
//
//   >= 15 questões utilizáveis
//   >= 75% com 4 alternativas
//   >= 90% do nº declarado no cabeçalho (quando existe)
//
// O exame entra em "review" (sem gabarito não há
// publicação), com o PDF com camada OCR anexado.
//
// Uso:
//   node scripts/import_up_ocr.mjs            (dry-run)
//   node scripts/import_up_ocr.mjs --apply
// =====================================================

import "dotenv/config";
import fs from "fs";
import path from "path";

import {
    sequelize,
    Exam,
    ExamDocument,
    ExamExtractionJob,
    Subject
} from "../src/models/index.js";

import ExamExtractionService
    from "../src/services/examExtractionService.js";

import {
    isUsable,
    statedCount,
    readQuestions
} from "./lib/upLayout.mjs";

const OCR_DIR = path.resolve(".scratch/up-ocr");
const TARGETS = path.resolve(".scratch/up-ocr-targets.json");
const UPLOADS = path.resolve("src/uploads/exams");
const MANIFEST = path.resolve(".scratch/up-ocr-import.json");
const APPLY = process.argv.includes("--apply");

const UNIVERSITY_ID = 6;

const SUBJECTS = {
    biologia: { id: 33, name: "Biologia" },
    "biologia i": { id: 7, name: "Biologia I" },
    "biologia ii": { id: 8, name: "Biologia II" },
    quimica: { id: 34, name: "Química" },
    fisica: { id: 2, name: "Física" },
    geografia: { id: 6, name: "Geografia" },
    historia: { id: 32, name: "História" },
    filosofia: { id: 22, name: "Filosofia" },
    filosofica: { id: 22, name: "Filosofia" },
    frances: { id: 23, name: "Francês" },
    ingles: { id: 24, name: "Inglês" },
    ingl: { id: 24, name: "Inglês" },
    desenho: { id: 25, name: "Desenho" },
    matematica: { id: 1, name: "Matemática" },
    "aptidao em desenho": { id: 36, name: "Aptidão em Desenho" },
    portugues: { id: 4, name: "Português" },
    "portugues i": { id: 15, name: "Português I" },
    "portugues ii": { id: 16, name: "Português II" }
};

const normalize = (value) => String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[_\-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const parseName = (fileName) => {

    const base = fileName
        .replace(/\.pdf$/i, "")
        .replace(/\s+/g, " ")
        .trim();

    if (/resolucao|correc/i.test(base)) return null;
    if (/^00_/i.test(base)) return null;

    if (/ensino_superior_up/i.test(base)) {
        const parts = base.split("_").filter(Boolean);
        const yearIndex = parts.findIndex((part) => /^(19|20)\d{2}$/.test(part));
        if (yearIndex < 4) return null;
        return {
            subject: normalize(parts.slice(4, yearIndex).join(" ")),
            year: Number(parts[yearIndex])
        };
    }

    const dashed = base.match(/^([a-zçãéêóíú]+)-((?:19|20)\d{2})-(enunciado|resolucao)/i);
    if (dashed) {
        if (/resolucao/i.test(dashed[3])) return null;
        return { subject: normalize(dashed[1]), year: Number(dashed[2]) };
    }

    const plain = base.match(/^([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ 0-9]*?)[\s_]*((?:19|20)\d{2})(?:\s*-\s*\d+)?$/);
    if (plain) {
        let name = normalize(plain[1]);
        const serie = name.match(/^([a-z]+)\s*2$/);
        if (serie) name = `${serie[1]} ii`;
        return { subject: name, year: Number(plain[2]) };
    }

    return null;
};

const audit = (questions, text) => {

    const problems = [];
    const mains = questions
        .filter(isUsable)
        .sort((a, b) => a.question_number - b.question_number);

    if (mains.length === 0) return { ok: false, problems: ["nenhuma questão utilizável"], mains };

    if (mains.length < 15) problems.push(`só ${mains.length} questões utilizáveis`);

    const four = mains.filter((question) => (question.options || []).length === 4).length;
    if (four / mains.length < 0.75) problems.push(`só ${four}/${mains.length} com 4 alternativas`);

    const stated = statedCount(text);
    if (stated && mains.length < stated * 0.9) problems.push(`só ${mains.length} de ${stated} questões`);

    return { ok: problems.length === 0, problems, mains, stated };
};

// --- base ---------------------------------------------

const subjects = await Subject.findAll();
const exams = await Exam.findAll({ where: { university_id: UNIVERSITY_ID }, raw: true });

const existsInBase = (subjectId, year) =>
    exams.some((exam) => Number(exam.subject_id) === Number(subjectId) && Number(exam.year) === year);

// --- candidatos ---------------------------------------

const targets = JSON.parse(fs.readFileSync(TARGETS, "utf8"));
const candidates = new Map();
const skipped = [];

for (const target of targets) {

    const rel = target.file;
    const ocrPath = path.join(OCR_DIR, rel);

    if (!fs.existsSync(ocrPath)) {
        skipped.push({ file: rel, reason: "sem OCR" });
        continue;
    }

    const fileName = path.basename(rel);
    const meta = parseName(fileName);

    if (!meta) {
        skipped.push({ file: rel, reason: "nome fora do padrão" });
        continue;
    }

    const subject = SUBJECTS[meta.subject];
    if (!subject) {
        skipped.push({ file: rel, reason: `disciplina desconhecida: ${meta.subject}` });
        continue;
    }

    if (existsInBase(subject.id, meta.year)) {
        skipped.push({ file: rel, reason: `já existe na base (${subject.name} ${meta.year})` });
        continue;
    }

    let text = "";
    let questions = [];

    try {
        ({ text, questions } = await readQuestions(ocrPath));
    } catch (error) {
        skipped.push({ file: rel, reason: `PDF ilegível: ${error.message}` });
        continue;
    }

    const check = audit(questions, text);
    const key = `${subject.id}|${meta.year}`;
    const entry = {
        key,
        file: rel,
        fileName,
        ocrPath,
        subject_id: subject.id,
        subject_name: subject.name,
        year: meta.year,
        stated: check.stated,
        problems: check.problems,
        mains: check.mains
    };

    const previous = candidates.get(key);
    if (!previous || entry.mains.length > previous.mains.length) {
        if (previous) {
            skipped.push({
                file: previous.file,
                reason: `variante com menos questões (${previous.mains.length}) do mesmo exame`
            });
        }
        candidates.set(key, entry);
    } else {
        skipped.push({
            file: rel,
            reason: `variante com menos questões (${entry.mains.length}) do mesmo exame`
        });
    }
}

const ready = [...candidates.values()].filter((candidate) => !candidate.problems.length);
const incomplete = [...candidates.values()].filter((candidate) => candidate.problems.length);

console.log(`alvos com OCR: ${targets.length} | exames candidatos: ${candidates.size}`);
console.log(`prontos a importar: ${ready.length} | ainda incompletos: ${incomplete.length}\n`);

for (const candidate of ready) {
    console.log(
        `OK   ${String(candidate.mains.length).padStart(3)}q ` +
        `${candidate.subject_name.padEnd(20)} ${candidate.year}  ` +
        `(caderno: ${candidate.stated ?? "?"})  ${candidate.file}`
    );
}

console.log("\n--- incompletos ---");
for (const candidate of incomplete.sort((a, b) => b.mains.length - a.mains.length)) {
    console.log(
        `${String(candidate.mains.length).padStart(3)}q ` +
        `${candidate.subject_name.padEnd(20)} ${candidate.year}  ` +
        `${candidate.problems.join("; ")}`
    );
}

if (!APPLY) {
    console.log("\nMODO: dry-run (use --apply)");
    await sequelize.close();
    process.exit(0);
}

// --- aplicação ----------------------------------------

if (!fs.existsSync(UPLOADS)) fs.mkdirSync(UPLOADS, { recursive: true });

const results = [];

for (const candidate of ready) {

    try {

        const subject = await Subject.findByPk(candidate.subject_id);

        const exam = await Exam.create({
            university_id: UNIVERSITY_ID,
            subject_id: candidate.subject_id,
            title: `Exame de Admissão UP — ${candidate.subject_name} ${candidate.year}`,
            year: candidate.year,
            exam_type: "admission",
            total_questions: 0,
            total_marks: 0,
            duration_minutes: 120,
            status: "draft",
            description:
                `Disciplina: ${subject?.name || candidate.subject_name}` +
                ` · texto obtido por OCR` +
                (candidate.stated
                    ? ` · ${candidate.mains.length} de ${candidate.stated} questões`
                    : "")
        });

        const numbered = candidate.mains.map((question, index) => ({
            ...question,
            original_number: question.question_number,
            question_number: index + 1
        }));

        const stamp = Date.now();
        const slug = candidate.fileName
            .toLowerCase()
            .replace(/\.pdf$/, "")
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, "");
        const fileName = `${stamp}-${slug}-ocr.pdf`;
        const destPath = path.join(UPLOADS, fileName);
        fs.copyFileSync(candidate.ocrPath, destPath);

        const document = await ExamDocument.create({
            exam_id: exam.id,
            file_name: fileName,
            original_name: candidate.fileName,
            file_path: path.relative(process.cwd(), destPath).split(path.sep).join("/"),
            file_type: "application/pdf",
            file_size: fs.statSync(destPath).size,
            document_type: "exam",
            status: "processed"
        });

        const job = await ExamExtractionJob.create({
            exam_document_id: document.id,
            status: "completed",
            processed_pages: 0,
            total_questions: numbered.length,
            started_at: new Date(),
            completed_at: new Date()
        });

        await ExamExtractionService.saveExtractedQuestions(job.id, exam.id, numbered);

        await exam.update({
            total_questions: numbered.length,
            total_marks: numbered.length,
            status: "review"
        });

        console.log(`#${exam.id} ${exam.title} — ${numbered.length} questões`);
        results.push({
            id: exam.id,
            title: exam.title,
            questions: numbered.length,
            stated: candidate.stated,
            source: candidate.file,
            map: numbered.map((question) => ({
                n: question.question_number,
                original: question.original_number
            }))
        });

    } catch (error) {
        console.log(`ERRO ${candidate.subject_name} ${candidate.year} — ${error.message}`);
        results.push({
            title: `${candidate.subject_name} ${candidate.year}`,
            source: candidate.file,
            error: error.message
        });
    }
}

fs.writeFileSync(MANIFEST, JSON.stringify({ results, skipped }, null, 1));

const ok = results.filter((result) => !result.error).length;
console.log(`\nimportados: ${ok} | falhas: ${results.length - ok}`);
console.log(`manifesto: ${MANIFEST}`);

await sequelize.close();
process.exit(results.some((result) => result.error) ? 1 : 0);
