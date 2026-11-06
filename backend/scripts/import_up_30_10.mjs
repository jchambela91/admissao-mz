// =====================================================
// IMPORTAÇÃO — "D:\Admissao MZ\Exames UP"
//
// Carrega os enunciados da pasta para a universidade UP
// (universidade_id 6). Para cada PDF:
//   1. lê disciplina/ano do nome do ficheiro;
//   2. salta exames que já existem na base (mesma
//      disciplina + ano);
//   3. normaliza o texto dos cadernos UP (alternativas
//      emendadas numa só linha passam a uma por linha)
//      e extrai as questões;
//   4. valida: cada questão com >= 2 alternativas, sem
//      alternativas vazias, nº coerente com o enunciado;
//   5. renumera 1..N (o caderno pode perder uma questão
//      que está só na imagem) e guarda no exame;
//   6. copia o PDF para src/uploads/exams + ExamDocument.
//
// O manifesto (.scratch/up-import.json) guarda, por
// questão, o número que tinha no caderno — é o que os
// gabaritos usam.
//
// Uso:
//   node scripts/import_up_30_10.mjs            (dry-run)
//   node scripts/import_up_30_10.mjs --apply
// =====================================

import "dotenv/config";
import fs from "fs";
import path from "path";
import crypto from "crypto";

import {
    sequelize,
    Exam,
    ExamDocument,
    ExamExtractionJob,
    ExtractedQuestion,
    ExtractedQuestionOption,
    Subject
} from "../src/models/index.js";

import ExamExtractionService
    from "../src/services/examExtractionService.js";

import {
    normalizeLayout,
    isUsable,
    statedCount,
    readQuestions
} from "./lib/upLayout.mjs";

const ROOT = String.raw`D:\Admissao MZ\Exames UP`;
const UPDIR = path.resolve("src/uploads/exams");
const APPLY = process.argv.includes("--apply");

const UNIVERSITY_ID = 6; // Universidade Pedagógica (UP)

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
    .replace(/[_\s]+/g, " ")
    .trim();

// -----------------------------------------------------
// NOME DO FICHEIRO -> METADADOS
// -----------------------------------------------------

const parseName = (fileName) => {

    const base = fileName
        .replace(/\.pdf$/i, "")
        .replace(/\s+/g, " ")
        .trim();

    if (/_resolucao|_correccao/i.test(base)) {
        return { skip: "ficheiro de resolução (não é enunciado)" };
    }

    // "954_Ensino_Superior_UP_Português_II_2023_Normal_enunciado"
    if (/ensino_superior_up/i.test(base)) {
        const parts = base.split("_").filter(Boolean);
        const yearIndex = parts.findIndex((part) => /^(19|20)\d{2}$/.test(part));
        if (yearIndex < 4) return null;
        const subjectName = parts.slice(4, yearIndex).join(" ").trim();
        return {
            subject: normalize(subjectName),
            year: Number(parts[yearIndex])
        };
    }

    // "biologia-2007-enunciado-241"
    const dashed = base.match(/^([a-zçãéêóíú]+)-((?:19|20)\d{2})-(enunciado|resolucao)/i);
    if (dashed) {
        if (/resolucao/i.test(dashed[3])) {
            return { skip: "ficheiro de resolução (não é enunciado)" };
        }
        return { subject: normalize(dashed[1]), year: Number(dashed[2]) };
    }

    // "BIOLOGIA2_2025" / "PORTUGUES II_2025" / "Fisica 2026" / "Geografia 2026-1"
    const plain = base.match(/^([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ 0-9]*?)[\s_]*((?:19|20)\d{2})(?:\s*-\s*\d+)?$/);
    if (plain) {
        let name = normalize(plain[1]);
        const serie = name.match(/^([a-z]+)\s*2$/);
        if (serie) name = `${serie[1]} ii`;
        return { subject: name, year: Number(plain[2]) };
    }

    return null;
};

// -----------------------------------------------------
// VERIFICAÇÃO
// -----------------------------------------------------

const usable = isUsable;

const audit = (questions, text) => {

    const problems = [];
    const mains = questions
        .filter(usable)
        .sort((a, b) => a.question_number - b.question_number);

    if (mains.length === 0) {
        return { ok: false, problems: ["nenhuma questão utilizável"], mains };
    }

    if (mains.length < 15) {
        problems.push(`só ${mains.length} questões utilizáveis`);
    }

    const four = mains.filter((question) => (question.options || []).length === 4).length;
    if (four / mains.length < 0.75) {
        problems.push(`só ${four}/${mains.length} questões com 4 alternativas`);
    }

    const stated = statedCount(text);
    if (stated && mains.length < stated * 0.9) {
        problems.push(`só ${mains.length} de ${stated} questões`);
    }

    return {
        ok: problems.length === 0,
        problems,
        mains,
        stated,
        dropped: questions.length - mains.length
    };
};

// -----------------------------------------------------
// RECONCILIAÇÃO COM A BASE
// -----------------------------------------------------

const allExams = await Exam.findAll({ where: { university_id: UNIVERSITY_ID } });

const examExists = (subjectId, year) =>
    allExams.some(
        (exam) => Number(exam.subject_id) === subjectId && Number(exam.year) === year
    );

const files = [];
const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) { walk(full); continue; }
        if (!/\.pdf$/i.test(entry.name)) continue;
        if (/^(00_|UP_Quimica)/i.test(entry.name)) continue;
        files.push(full);
    }
};
walk(ROOT);

const plans = [];
const skipped = [];
const seenHash = new Map();

for (const file of files.sort()) {

    const fileName = path.basename(file);
    const meta = parseName(fileName);

    if (!meta) {
        skipped.push({ file: fileName, reason: "nome fora do padrão" });
        continue;
    }

    if (meta.skip) {
        skipped.push({ file: fileName, reason: meta.skip });
        continue;
    }

    const subject = SUBJECTS[meta.subject];
    if (!subject) {
        skipped.push({ file: fileName, reason: `disciplina desconhecida: ${meta.subject}` });
        continue;
    }

    if (examExists(subject.id, meta.year)) {
        skipped.push({ file: fileName, reason: `já existe na base (${subject.name} ${meta.year})` });
        continue;
    }

    const hash = crypto.createHash("md5").update(fs.readFileSync(file)).digest("hex");
    if (seenHash.has(hash)) {
        skipped.push({ file: fileName, reason: `cópia de ${seenHash.get(hash)}` });
        continue;
    }
    seenHash.set(hash, fileName);

    let text = "";
    let questions = [];

    try {
        ({ text, questions } = await readQuestions(file));
    } catch (error) {
        skipped.push({ file: fileName, reason: `PDF ilegível: ${error.message}` });
        continue;
    }

    const check = audit(questions, text);

    if (!check.ok) {
        skipped.push({ file: fileName, reason: check.problems.join("; ") });
        continue;
    }

    const numbered = check.mains.map((question, index) => ({
        ...question,
        original_number: question.question_number,
        question_number: index + 1
    }));

    plans.push({
        file,
        fileName,
        subject_id: subject.id,
        subject_name: subject.name,
        year: meta.year,
        title: `Exame de Admissão UP — ${subject.name} ${meta.year}`,
        stated: check.stated,
        dropped: check.dropped,
        questions: numbered
    });
}

console.log(`PDFs: ${files.length} | a importar: ${plans.length} | ignorados: ${skipped.length}\n`);

for (const plan of plans) {
    console.log(
        `NOVO ${String(plan.questions.length).padStart(3)}q ` +
        `${plan.subject_name.padEnd(20)} ${plan.year}  ` +
        `(caderno: ${plan.stated ?? "?"}` +
        (plan.dropped ? `, ${plan.dropped} descartada(s)` : "") + `)  ` +
        path.relative(ROOT, plan.file)
    );
}

console.log("\n--- ignorados ---");
for (const item of skipped) {
    console.log(`${item.file.padEnd(66)} ${item.reason}`);
}

if (!APPLY) {
    console.log("\nMODO: dry-run (use --apply)");
    await sequelize.close();
    process.exit(0);
}

// -----------------------------------------------------
// APLICAÇÃO
// -----------------------------------------------------

if (!fs.existsSync(UPDIR)) fs.mkdirSync(UPDIR, { recursive: true });

const results = [];

for (const plan of plans) {

    let exam = null;

    try {
        const subject = await Subject.findByPk(plan.subject_id);

        exam = await Exam.create({
            university_id: UNIVERSITY_ID,
            subject_id: plan.subject_id,
            title: plan.title,
            year: plan.year,
            exam_type: "admission",
            total_questions: 0,
            total_marks: 0,
            duration_minutes: 120,
            status: "draft",
            description: `Disciplina: ${subject?.name || plan.subject_name}`
        });

        const stamp = Date.now();
        const slug = plan.fileName
            .toLowerCase()
            .replace(/\.pdf$/, "")
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, "");
        const fileName = `${stamp}-${slug}.pdf`;
        const destPath = path.join(UPDIR, fileName);
        fs.copyFileSync(plan.file, destPath);

        const document = await ExamDocument.create({
            exam_id: exam.id,
            file_name: fileName,
            original_name: plan.fileName,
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
            total_questions: plan.questions.length,
            started_at: new Date(),
            completed_at: new Date()
        });

        await ExamExtractionService.saveExtractedQuestions(
            job.id,
            exam.id,
            plan.questions
        );

        await exam.update({
            total_questions: plan.questions.length,
            total_marks: plan.questions.length,
            status: "review"
        });

        console.log(`OK #${exam.id} ${exam.title} — ${plan.questions.length} questões`);
        results.push({
            id: exam.id,
            title: exam.title,
            questions: plan.questions.length,
            stated: plan.stated,
            subject: plan.subject_name,
            year: plan.year,
            map: plan.questions.map((q) => ({
                n: q.question_number,
                original: q.original_number
            }))
        });

    } catch (error) {
        console.log(`ERRO ${plan.title} — ${error.message}`);
        results.push({ title: plan.title, error: error.message, id: exam?.id });
    }
}

fs.writeFileSync(
    ".scratch/up-import.json",
    JSON.stringify({ results, skipped }, null, 1)
);

const ok = results.filter((r) => !r.error).length;
console.log(`\nimportados: ${ok} | falhas: ${results.length - ok}`);

await sequelize.close();
process.exit(results.some((r) => r.error) ? 1 : 0);
