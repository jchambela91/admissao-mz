// =====================================================
// ISCISA — INSTITUIÇÃO DE NÍVEL MÉDIO
//
// O ISCISA não é uma faculdade/universidade: é um
// Instituto de Ciências de Saúde que forma técnicos de
// saúde em qualificações de nível médio inicial e de
// especialização (Circular nº 3/2026 do Ministério da
// Saúde). Este script:
//
//   1. ajusta o registo do ISCISA (nome e descrição);
//   2. cria as 10 qualificações da Tabela 1 da Circular;
//   3. liga cada qualificação às disciplinas de exame
//      (Português, Química, Física, Biologia, Matemática);
//   4. arquiva a Circular como edital do ISCISA;
//   5. confere se todos os PDF da pasta ISCISA estão
//      ligados a um exame.
//
// Uso:
//   node scripts/setup_iscisa.mjs            (dry-run)
//   node scripts/setup_iscisa.mjs --apply
// =====================================

import "dotenv/config";
import fs from "fs";
import path from "path";

import {
    sequelize,
    University,
    Course,
    CourseSubject,
    Subject,
    Edital,
    Exam,
    ExamDocument
} from "../src/models/index.js";

const APPLY = process.argv.includes("--apply");
const ISCISA = 12;
const FOLDER = ".scratch/iscisa/src/ISCISA";
const UPLOADS = "src/uploads/editais";

const normalize = (value) => String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

// -----------------------------------------------------
// TABELA 1 — QUALIFICAÇÕES E DISCIPLINAS DE EXAME
// -----------------------------------------------------

const QUALIFICATIONS = [
    { name: "Técnicos de Laboratório", subjects: ["Português", "Química"] },
    { name: "Técnicos de Fisioterapia", subjects: ["Português", "Física"] },
    { name: "Técnicos de Imagiologia", subjects: ["Português", "Física"] },
    { name: "Enfermagem Geral", subjects: ["Português", "Biologia"] },
    { name: "Enfermagem Saúde Materno-Infantil", subjects: ["Português", "Biologia"] },
    { name: "Técnicos de Psiquiatria", subjects: ["Português", "Biologia"] },
    { name: "Técnicos de Medicina Geral", subjects: ["Português", "Biologia"] },
    { name: "Técnicos de Oftalmologia", subjects: ["Português", "Biologia"] },
    { name: "Qualificações de Especialização", subjects: [], note: "Avaliação documental e exame prático" },
    { name: "Agentes Polivalentes de Saúde", subjects: ["Português", "Matemática"] }
];

const slugify = (value) => normalize(value).replace(/\s+/g, "-");

const university = await University.findByPk(ISCISA);
if (!university) {
    console.error("ISCISA (universidade 12) não encontrado");
    process.exit(1);
}

console.log(`ISCISA: ${university.name}`);

// -----------------------------------------------------
// 1. INSTITUIÇÃO
// -----------------------------------------------------

const description =
    "Instituto de Ciências de Saúde (ISCISA) — formação de nível médio, " +
    "não é uma faculdade. Qualificações de nível médio inicial (Técnicos de " +
    "Laboratório, Fisioterapia, Imagiologia, Enfermagem Geral, Enfermagem " +
    "Saúde Materno-Infantil, Psiquiatria, Medicina Geral e Oftalmologia), " +
    "qualificações de especialização (avaliação documental e exame prático) " +
    "e Agentes Polivalentes de Saúde. Admissão por exame de conhecimento " +
    "(Português, Química, Física, Biologia ou Matemática, conforme a " +
    "qualificação) — Circular nº 3 do Ministério da Saúde, 2027.";

const patch = {
    name: "Instituto de Ciências de Saúde",
    short_name: "ISCISA",
    description
};

if (APPLY) await university.update(patch);
console.log(`nome: ${patch.name} | short: ${patch.short_name} | descrição atualizada`);

// -----------------------------------------------------
// 2. QUALIFICAÇÕES E DISCIPLINAS
// -----------------------------------------------------

const subjects = await Subject.findAll();
const subjectByName = new Map(subjects.map((subject) => [subject.name, subject]));

const missingSubjects = QUALIFICATIONS
    .flatMap((item) => item.subjects)
    .filter((name, index, list) => list.indexOf(name) === index)
    .filter((name) => !subjectByName.has(name));

if (missingSubjects.length) {
    console.error(`disciplinas inexistentes: ${missingSubjects.join(", ")}`);
    process.exit(1);
}

const summary = [];

for (const qualification of QUALIFICATIONS) {
    const slug = slugify(qualification.name);
    const examLine = qualification.subjects.length
        ? `Exame de admissão: ${qualification.subjects.join(" e ")}.`
        : `${qualification.note}.`;

    const data = {
        university_id: ISCISA,
        faculty_id: null,
        name: qualification.name,
        slug,
        description: `ISCISA — nível médio. ${examLine}`,
        status: 1
    };

    let course = await Course.findOne({ where: { university_id: ISCISA, slug } });

    if (course) {
        if (APPLY) await course.update({ name: data.name, description: data.description, status: 1 });
    } else {
        course = APPLY
            ? await Course.create(data)
            : { id: null, ...data };
    }

    const links = [];

    for (const name of qualification.subjects) {
        const subject = subjectByName.get(name);
        const existing = course.id
            ? await CourseSubject.findOne({ where: { course_id: course.id, subject_id: subject.id } })
            : null;

        if (!existing) {
            if (APPLY && course.id) {
                await CourseSubject.create({
                    course_id: course.id,
                    subject_id: subject.id,
                    required: 1,
                    weight: 1
                });
            }
            links.push(name);
        }
    }

    summary.push({
        course: course.id,
        name: qualification.name,
        subjects: qualification.subjects,
        created: !course.id || links.length > 0
    });

    console.log(
        `#${course.id ?? "(novo)"} ${qualification.name} — ${examLine}` +
        (links.length ? ` [ligado: ${links.join(", ")}]` : "")
    );
}

// -----------------------------------------------------
// 3. CIRCULAR COMO EDITAL
// -----------------------------------------------------

const circular = fs.readdirSync(FOLDER)
    .find((file) => /\.pdf$/i.test(file) && /circular/i.test(file));

if (!circular) {
    console.log("circular: não encontrada na pasta");
} else {
    const title = "Circular nº 3 — Concurso de Admissão às Qualificações de Saúde 2027 (ISCISA)";
    const existing = await Edital.findOne({ where: { university_id: ISCISA, title } });

    if (existing) {
        console.log(`edital: já registado (#${existing.id})`);
    } else if (!APPLY) {
        console.log(`edital: seria criado — ${circular}`);
    } else {
        fs.mkdirSync(UPLOADS, { recursive: true });
        const fileName = `${Date.now()}-circular-iscisa-2027.pdf`;
        const target = path.join(UPLOADS, fileName);
        fs.copyFileSync(path.join(FOLDER, circular), target);

        const created = await Edital.create({
            university_id: ISCISA,
            title,
            file_name: fileName,
            original_name: circular,
            file_path: target.replace(/\\/g, "/"),
            file_type: "application/pdf",
            file_size: fs.statSync(target).size
        });

        console.log(`edital: criado (#${created.id})`);
    }
}

// -----------------------------------------------------
// 4. CONFERE OS EXAMES DA PASTA
// -----------------------------------------------------

const files = fs.readdirSync(FOLDER, { recursive: true })
    .filter((file) => typeof file === "string" && /\.pdf$/i.test(file))
    .filter((file) => !/circular/i.test(file))
    .map((file) => path.basename(file));

const exams = await Exam.findAll({ where: { university_id: ISCISA } });
const documents = await ExamDocument.findAll({
    where: { exam_id: exams.map((exam) => exam.id) }
});

const withDocument = new Set(documents.map((document) => document.original_name));

const missing = files.filter((file) => !withDocument.has(file));
const withoutQuestions = [];

for (const exam of exams) {
    const links = await sequelize.query(
        "SELECT COUNT(*) AS total FROM exam_questions WHERE exam_id = ?",
        { replacements: [exam.id] }
    );
    if (!Number(links[0][0].total)) withoutQuestions.push(exam.title);
}

console.log(`\nexames ISCISA na base: ${exams.length} | PDF na pasta: ${files.length}`);
console.log(`PDF sem exame correspondente: ${missing.length}${missing.length ? " — " + missing.join(", ") : ""}`);
console.log(`exames sem questões extraídas: ${withoutQuestions.length}${withoutQuestions.length ? " — " + withoutQuestions.join(", ") : ""}`);

if (!APPLY) console.log("\nMODO: dry-run (use --apply)");

await sequelize.close();
