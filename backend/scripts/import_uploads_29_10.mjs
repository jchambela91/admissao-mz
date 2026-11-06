// =====================================================
// IMPORTAÇÃO — "D:\Admissao MZ\Exames Uploads 29-10-2026"
//
// Carrega todos os enunciados da pasta. Para cada PDF:
//   1. lê instituição/disciplina/ano/variante do nome;
//   2. reaproveita o exame existente na BD ou cria um novo;
//   3. copia o PDF para src/uploads/exams e regista o
//      ExamDocument;
//   4. corre a extração de questões (in-process).
//
// Os simulados AdmissaoMZ de Física (FISICA/SIMULACAO)
// entram como exam_type="mock" na UEM.
//
// Uso:
//   node scripts/import_uploads_29_10.mjs           (dry-run)
//   node scripts/import_uploads_29_10.mjs --apply
// =====================================

import "dotenv/config";
import fs from "fs";
import path from "path";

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

const ROOT = String.raw`D:\Admissao MZ\Exames Uploads 29-10-2026`;
const UPDIR = path.resolve("src/uploads/exams");
const APPLY = process.argv.includes("--apply");

const ROMAN = { I: 1, II: 2, III: 3, IV: 4 };

// instituição no nome -> university_id
const UNIVERSITIES = {
    UEM: 1,
    ISCISA: 12
};

// disciplina (subject_id) por instituição
const SUBJECTS_UEM = {
    "Matemática": 1,
    "Matemática I": 12,
    "Matemática II": 13,
    "Matemática III": 14,
    "Física": 2,
    "Física I": 11,
    "Física II": 47,
    "Biologia": 33,
    "Biologia I": 7,
    "Biologia II": 8,
    "Biologia III": 46,
    "Química": 34,
    "Química I": 9,
    "Química II": 10,
    "Português": 4,
    "Português I": 15,
    "Português II": 16,
    "Português III": 17,
    "Português IV": 48,
    "História": 32,
    "História I": 18,
    "História II": 19,
    "Geografia": 6,
    "Geografia I": 20,
    "Geografia II": 21,
    "Filosofia": 22,
    "Francês": 23,
    "Inglês": 24,
    "Desenho": 25,
    "Inquérito Sociolinguístico": 26,
    "Prova Escrita de Música": 28,
    "Prova Escrita de Teatro": 30
};

const SUBJECTS_ISCISA = {
    "Anestesia": 39,
    "Biologia": 33,
    "Cirurgia": 40,
    "Enfermagem Geral": 42,
    "Física": 2,
    "História": 32,
    "Instrumentação": 43,
    "Matemática": 1,
    "Nutrição e Saúde Pública": 44,
    "Português": 4,
    "Química": 34,
    "Saúde Materna e Pediatria": 45
};

const normalizeText = (value) => String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

// -----------------------------------------------------
// NOME DO FICHEIRO -> METADADOS
// -----------------------------------------------------

/**
 * "623_Ensino_Superior_UEM_Física_I_2021_Normal_enunciado.pdf"
 *   -> { inst: "UEM", subject: "Física", roman: "I",
 *        year: 2021, variant: "Normal" }
 *
 * "222_12ª_Classe_Escola_Secundária_Francês_2011_II_enunciado.pdf"
 *   -> { inst: "ESCOLA", ... }
 */
const parseName = (fileName) => {
    const base = fileName
        .replace(/_enunciado\.pdf$/i, "")
        .replace(/\.pdf$/i, "");

    const parts = base.split("_");
    // remove o prefixo numérico
    if (/^\d+$/.test(parts[0])) parts.shift();

    let inst = null;
    let level = null;

    const joined = parts.join(" ");

    if (/Ensino Superior UEM/i.test(joined.replace(/_/g, " "))) {
        inst = "UEM";
        level = "Ensino Superior";
        parts.splice(0, 3); // Ensino, Superior, UEM
    } else if (/Ensino Superior ISCISA/i.test(joined.replace(/_/g, " "))) {
        inst = "ISCISA";
        level = "Ensino Superior";
        parts.splice(0, 3);
    } else if (/^12ª$|^12ª Classe/i.test(parts.join(" "))) {
        inst = "ESCOLA";
        level = "12ª Classe";
        // remove 12ª, Classe, Escola, Secundária
        while (parts.length && !/^[A-ZÀ-Ý][a-zà-ÿ]/.test(parts[0])) parts.shift();
        parts.splice(0, 2); // Escola, Secundária (se existirem)
    } else {
        return null;
    }

    // ano
    const yearIndex = parts.findIndex((part) => /^(19|20)\d{2}$/.test(part));
    if (yearIndex < 0) return null;

    const year = Number(parts[yearIndex]);
    const subjectParts = parts.slice(0, yearIndex);
    const after = parts.slice(yearIndex + 1);

    // variante romana dentro da disciplina: Física_I_2021
    let roman = null;
    const last = subjectParts[subjectParts.length - 1];
    if (subjectParts.length > 1 && ROMAN[last?.toUpperCase()]) {
        roman = last.toUpperCase();
        subjectParts.pop();
    }

    const variant = after.find((part) => /^(Normal|I|II|III|IV)$/i.test(part)) || "Normal";

    return {
        inst,
        level,
        subject: subjectParts.join(" ").trim(),
        roman,
        year,
        variant: variant.toUpperCase()
    };
};

const subjectIdFor = (inst, subject, roman) => {
    const table = inst === "ISCISA" ? SUBJECTS_ISCISA : SUBJECTS_UEM;
    const name = roman ? `${subject} ${roman}` : subject;
    if (table[name]) return { id: table[name], name };
    if (table[subject]) return { id: table[subject], name: subject };
    return null;
};

const titleFor = (inst, subject, roman, year, variant, level) => {
    const uni = inst === "UEM" ? "UEM" : inst === "ISCISA" ? "ISCISA" : "Escola Secundária";
    const name = roman ? `${subject} ${roman}` : subject;
    const prefix = inst === "ESCOLA"
        ? `Exame da 12ª Classe — ${name}`
        : `Exame de Admissão ${uni} — ${name}`;
    const suffix = variant && !/^(NORMAL|I|II|III|IV)$/.test(variant)
        ? ` (${variant})`
        : "";
    return `${prefix} ${year}${suffix}`;
};

// -----------------------------------------------------
// RECOLHA
// -----------------------------------------------------

const files = [];

const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (entry.name === "Respostas") continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            walk(full);
            continue;
        }
        if (!/\.pdf$/i.test(entry.name)) continue;
        files.push(full);
    }
};

walk(ROOT);

const plans = [];
const skipped = [];

for (const file of files) {
    const fileName = path.basename(file);

    // simulados AdmissaoMZ de Física
    if (/\/SIMULACAO\//i.test(file.split(path.sep).join("/"))) {
        const match = fileName.match(/Simulado[_\s]*(\d{1,2})/i);
        if (!match) {
            skipped.push({ file, reason: "nome de simulado ilegível" });
            continue;
        }
        const number = Number(match[1]);
        const duplicate = /-1\.pdf$/i.test(fileName);
        plans.push({
            file,
            kind: "mock",
            university_id: 1,
            subject_id: 2,
            subject_name: "Física",
            year: 2026,
            exam_type: "mock",
            title: `Simulado AdmissaoMZ — Física ${String(number).padStart(2, "0")}`,
            number,
            duplicate
        });
        continue;
    }

    const meta = parseName(fileName);
    if (!meta) {
        skipped.push({ file, reason: "nome fora do padrão" });
        continue;
    }

    if (meta.inst === "ESCOLA") {
        skipped.push({ file, reason: "exame da 12ª classe (fora do âmbito de admissão)" });
        continue;
    }

    const subject = subjectIdFor(meta.inst, meta.subject, meta.roman);
    if (!subject) {
        skipped.push({ file, reason: `disciplina desconhecida: ${meta.subject}${meta.roman ? " " + meta.roman : ""}` });
        continue;
    }

    plans.push({
        file,
        kind: "exam",
        university_id: UNIVERSITIES[meta.inst],
        subject_id: subject.id,
        subject_name: subject.name,
        year: meta.year,
        exam_type: "admission",
        title: titleFor(meta.inst, meta.subject, meta.roman, meta.year, meta.variant),
        variant: meta.variant
    });
}

// -----------------------------------------------------
// RECONCILIAÇÃO COM A BD
// -----------------------------------------------------

const allExams = await Exam.findAll({ order: [["id", "ASC"]] });
const byKey = new Map();
for (const exam of allExams) {
    const key = `${exam.university_id}|${exam.year}|${exam.exam_type}`;
    if (!byKey.has(key)) byKey.set(key, []);
    byKey.get(key).push(exam);
}

// Alguns exames antigos estão na disciplina base (Matemática=1,
// Física=2, Química=34) com a variante no título, e não na
// disciplina "Matemática I"=12, etc. O título desempata.
const titleKey = (title) => normalizeText(title)
    .replace(/^exame de admissao [a-z]+ — /, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const findExam = (plan) => {
    const sameYear = (byKey.get(`${plan.university_id}|${plan.year}|${plan.exam_type}`) || []);

    if (plan.kind === "mock") {
        return sameYear.find((exam) => titleKey(exam.title).endsWith(plan.title.split("—").pop().trim().toLowerCase()))
            || sameYear.find((exam) => exam.title === plan.title)
            || null;
    }

    const expected = titleKey(plan.title);
    const exact = sameYear.find((exam) => titleKey(exam.title) === expected);
    if (exact) return exact;

    return null;
};

const shown = [];

for (const plan of plans) {
    if (plan.duplicate) {
        skipped.push({ file: plan.file, reason: "cópia duplicada (-1)" });
        continue;
    }

    plan.exam = findExam(plan);
    shown.push(plan);
}

console.log(`ficheiros PDF: ${files.length} | plano: ${shown.length} | ignorados: ${skipped.length}\n`);

for (const plan of shown) {
    const exam = plan.exam;
    let label = exam
        ? `#${exam.id} [${exam.status}] ${exam.title}`
        : `NOVO  ${plan.title}`;
    if (plan.conflict) label += `  << ${plan.conflict.length} candidatos`;
    console.log(`${path.relative(ROOT, plan.file).padEnd(72)} ${label}`);
}

console.log("\n--- ignorados ---");
for (const item of skipped) {
    console.log(`${path.relative(ROOT, item.file).padEnd(72)} ${item.reason}`);
}

const newCount = shown.filter((plan) => !plan.exam).length;
console.log(`\nnovos: ${newCount} | existentes: ${shown.length - newCount}`);

if (!APPLY) {
    console.log("MODO: dry-run (use --apply)");
    await sequelize.close();
    process.exit(0);
}

// -----------------------------------------------------
// APLICAÇÃO
// -----------------------------------------------------

if (!fs.existsSync(UPDIR)) fs.mkdirSync(UPDIR, { recursive: true });

const results = [];

for (const plan of shown) {
    let exam = plan.exam;

    try {
        if (!exam) {
            const subject = await Subject.findByPk(plan.subject_id);
            exam = await Exam.create({
                university_id: plan.university_id,
                subject_id: plan.subject_id,
                title: plan.title,
                year: plan.year,
                exam_type: plan.exam_type,
                total_questions: 0,
                status: "draft",
                description: `Disciplina: ${subject?.name || plan.subject_name}`
            });
            console.log(`\nNOVO #${exam.id} ${exam.title}`);
        } else {
            console.log(`\nEXISTENTE #${exam.id} ${exam.title} [${exam.status}]`);
        }

        let document = await ExamDocument.findOne({
            where: { exam_id: exam.id, document_type: "exam" },
            order: [["id", "DESC"]]
        });

        const questionsBefore = await ExtractedQuestion.count({ where: { exam_id: exam.id } });

        // Só se copia o PDF do enunciado quando o exame é novo
        // ou ainda não tem questões (evita duplicar 350 MB de
        // provas que já estão na base com o seu documento).
        if (!document && (plan.exam === null || questionsBefore === 0)) {
            const original = path.basename(plan.file);
            const stamp = Date.now();
            const slug = original
                .toLowerCase()
                .replace(/\.pdf$/, "")
                .replace(/[^a-z0-9]+/g, "-")
                .replace(/^-+|-+$/g, "");
            const fileName = `${stamp}-${slug}.pdf`;
            const destPath = path.join(UPDIR, fileName);
            fs.copyFileSync(plan.file, destPath);

            document = await ExamDocument.create({
                exam_id: exam.id,
                file_name: fileName,
                original_name: original,
                file_path: path.relative(process.cwd(), destPath).split(path.sep).join("/"),
                file_type: "application/pdf",
                file_size: fs.statSync(destPath).size,
                document_type: "exam",
                status: "uploaded"
            });
        }

        const existing = await ExtractedQuestion.count({ where: { exam_id: exam.id } });

        if (existing > 0) {
            console.log(`  ${existing} questões já extraídas — extração saltada`);
            results.push({ id: exam.id, title: exam.title, questions: existing, created: !plan.exam });
            continue;
        }

        const running = await ExamExtractionJob.findOne({
            where: { exam_document_id: document.id, status: ["pending", "processing"] }
        });
        if (running) {
            await running.update({ status: "failed", error_message: "re-extração local: job antigo" });
        }

        const job = await ExamExtractionJob.create({
            exam_document_id: document.id,
            status: "processing",
            processed_pages: 0,
            total_questions: 0,
            started_at: new Date()
        });

        const total = await ExamExtractionService.runExtraction(job, exam, document);

        await job.update({ status: "completed", total_questions: total, completed_at: new Date() });

        const answered = await ExtractedQuestion.count({
            where: { exam_id: exam.id },
            include: [{
                model: ExtractedQuestionOption, as: "options",
                required: true, where: { is_correct: true }
            }]
        });

        await exam.update({
            status: "review",
            total_questions: total
        });

        console.log(`  extraídas ${total} questões (${answered} com resposta)`);
        results.push({ id: exam.id, title: exam.title, questions: total, created: !plan.exam });
    } catch (error) {
        console.log(`  ERRO: ${error.message}`);
        results.push({ id: exam?.id, title: exam?.title, error: error.message });
    }
}

fs.writeFileSync(".scratch/upload29-import.json", JSON.stringify(results, null, 1));

const created = results.filter((item) => item.created && !item.error).length;
const failed = results.filter((item) => item.error).length;

console.log(`\n========== RESUMO ==========`);
console.log(`criados: ${created} | atualizados: ${results.length - created - failed} | falhas: ${failed}`);

await sequelize.close();
process.exit(failed ? 1 : 0);
