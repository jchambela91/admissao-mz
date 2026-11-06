// =====================================================
// IMPORTAÇÃO — EXAMES EM FALTA NA BASE DE DADOS
//
// Lê os PDFs de "D:\Admissao MZ\Exames Uploads -
// 22.10.2025" e cria os exames que ainda não existem
// no sistema. Cada ficheiro tem de estar listado em
// ENTRIES (disciplina/ano confirmados pela capa do PDF).
//
// Fluxo por exame:
//   1. cria o exame (ou salta se o título já existir);
//   2. copia o enunciado para src/uploads/exams e
//      regista o ExamDocument;
//   3. corre a extração de questões (in-process);
//   4. se houver resolução Passei, guarda-a como
//      answer_key, lê "Pergunta N / Resposta: X" e
//      marca a alternativa correta;
//   5. aprova as questões com uma única resposta;
//   6. publica SÓ se o exame tiver todas as questões
//      (1..N, com enunciado, alternativas e resposta);
//      caso contrário fica em "review".
//
// Uso:
//   node scripts/import_missing_exams.mjs            (dry run)
//   node scripts/import_missing_exams.mjs --apply
// =====================================================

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
    Topic,
    ExamQuestion
} from "../src/models/index.js";

import PdfExtractionService from "../src/services/pdfExtractionService.js";
import ExamExtractionService from "../src/services/examExtractionService.js";
import ExtractedQuestionService from "../src/services/extractedQuestionService.js";
import ExamService from "../src/services/examService.js";

const SRC = "D:/Admissao MZ/Exames Uploads - 22.10.2025";
const UPDIR = path.resolve("src/uploads/exams");
const APPLY = process.argv.includes("--apply");

const UNIVERSITY_UEM = 1;

// [enunciado, subject_id, título, ano, resolução|null]
const ENTRIES = [
    // ---------------- 2026 ----------------
    ["2026/biologia/Biologia-I-2026.pdf", 7, "Exame de Admissão UEM — Biologia I 2026", 2026, "2026/passei-biologia-2026-i-resolucao.pdf"],
    ["2026/biologia/Biologia-II-2026.pdf", 8, "Exame de Admissão UEM — Biologia II 2026", 2026, "2026/passei-biologia-2026-ii-resolucao.pdf"],
    ["2026/Filosofia-2026.pdf", 22, "Exame de Admissão UEM — Filosofia 2026", 2026, "2026/passei-filosofia-2026-resolucao.pdf"],
    ["2026/Fisica-2026.pdf", 11, "Exame de Admissão UEM — Física I 2026", 2026, "2026/passei-fisica-2026-resolucao.pdf"],
    ["2026/Frances-2026.pdf", 23, "Exame de Admissão UEM — Francês 2026", 2026, "2026/passei-frances-2026-resolucao.pdf"],
    ["2026/Geografia-I-2026.pdf", 20, "Exame de Admissão UEM — Geografia I 2026", 2026, "2026/passei-geografia-2026-i-resolucao.pdf"],
    ["2026/Geografia-II-2026.pdf", 21, "Exame de Admissão UEM — Geografia II 2026", 2026, "2026/passei-geografia-2026-ii-resolucao.pdf"],
    ["2026/Historia-I-2026.pdf", 18, "Exame de Admissão UEM — História I 2026", 2026, "2026/passei-historia-2026-i-resolucao.pdf"],
    ["2026/Historia-II-2026.pdf", 19, "Exame de Admissão UEM — História II 2026", 2026, "2026/passei-historia-2026-ii-resolucao.pdf"],
    ["2026/Inquerito-Socio-Linguistico-2026.pdf", 26, "Exame de Admissão UEM — Inquérito Sociolinguístico 2026", 2026, "2026/passei-inquerito-sociolinguistico-2026-resolucao.pdf"],
    ["2026/Matematica-I-2026.pdf", 12, "Exame de Admissão UEM — Matemática I 2026", 2026, "2026/passei-matematica-2026-i-resolucao.pdf"],
    ["2026/Matematica-II-2026.pdf", 13, "Exame de Admissão UEM — Matemática II 2026", 2026, "2026/passei-matematica-2026-ii-resolucao.pdf"],
    ["2026/Matematica-III-2026.pdf", 14, "Exame de Admissão UEM — Matemática III 2026", 2026, "2026/passei-matematica-2026-iii-resolucao.pdf"],
    ["2026/Musica-2026.pdf", 28, "Exame de Admissão UEM — Prova Escrita de Música 2026", 2026, "2026/passei-musica-2026-resolucao.pdf"],
    ["2026/Portugues-I-2026.pdf", 15, "Exame de Admissão UEM — Português I 2026", 2026, "2026/passei-portugues-2026-i-resolucao.pdf"],
    ["2026/Portugues-II-2026.pdf", 16, "Exame de Admissão UEM — Português II 2026", 2026, "2026/passei-portugues-2026-ii-resolucao.pdf"],
    ["2026/Portugues-III-2026.pdf", 17, "Exame de Admissão UEM — Português III 2026", 2026, "2026/passei-portugues-2026-iii-resolucao.pdf"],
    ["2026/Quimica-II-2026.pdf", 10, "Exame de Admissão UEM — Química II 2026", 2026, "2026/passei-quimica-2026-ii-resolucao.pdf"],
    ["2026/TEATRO-2026.pdf", 30, "Exame de Admissão UEM — Prova Escrita de Teatro 2026", 2026, "2026/passei-teatro-2026-resolucao.pdf"],

    // ---------------- antigos em falta ----------------
    ["2004/66ac80d8f161d_Universidade_UEM_Biologia_UEM-Biologia-2004.pdf", 33, "Exame de Admissão UEM — Biologia 2004", 2004, null],
    ["2004/66acfe933e2b0_Universidade_UEM_Quimica_UEM-Quimica-2004.pdf", 34, "Exame de Admissão UEM — Química 2004", 2004, null],
    ["2005/DGD-2005-P1-UEM.pdf", 25, "Exame de Admissão UEM — Desenho 2005", 2005, null],
    ["2007/DGD-2007-P1-UEM.pdf", 25, "Exame de Admissão UEM — Desenho 2007", 2007, null],
    ["2009/DGD-2009-P2-UEM.pdf", 25, "Exame de Admissão UEM — Desenho 2009", 2009, null],
    ["2010/DGD-2010-P2-UEM.pdf", 25, "Exame de Admissão UEM — Desenho 2010", 2010, null],
    ["2011/DGD-2011-P2-UEM.pdf", 25, "Exame de Admissão UEM — Desenho 2011", 2011, null],
    ["2012/DGD-2012-P2-UEM.pdf", 25, "Exame de Admissão UEM — Desenho 2012", 2012, null],
    ["2013 exames/DGD-2013-UEM.pdf", 25, "Exame de Admissão UEM — Desenho 2013", 2013, null],
    ["2014/dgd-2014-UEM.pdf", 25, "Exame de Admissão UEM — Desenho 2014", 2014, null],
    ["2017/Desenho_2017.pdf", 25, "Exame de Admissão UEM — Desenho 2017", 2017, null],
    ["2012/66acf304f3f78_Universidade_UEM_Fisica_UEM-Fisica-2012.pdf", 2, "Exame de Admissão UEM — Física 2012", 2012, null],
    ["2013/UEM-Ingles-2016 (mozapende.blogspot.com).pdf", 24, "Exame de Admissão UEM — Inglês 2016", 2016, null],
    ["2014/Ingles-2014-UEM.pdf", 24, "Exame de Admissão UEM — Inglês 2014", 2014, null],
    ["2016/UEM-2016-Musica.pdf", 28, "Exame de Admissão UEM — Prova Escrita de Música 2016", 2016, null],
    ["2016/662ffe055a834_EXAME_DE_TEATRO_2016.pdf", 30, "Exame de Admissão UEM — Prova Escrita de Teatro 2016", 2016, null],
    ["2017/Inquerito-Sociolinguistico_2017.pdf", 26, "Exame de Admissão UEM — Inquérito Sociolinguístico 2017", 2017, null],
    ["2018/Inquerito_2018.pdf", 26, "Exame de Admissão UEM — Inquérito Sociolinguístico 2018", 2018, null],
    ["2021/Inquerito-2021.pdf", 26, "Exame de Admissão UEM — Inquérito Sociolinguístico 2021", 2021, null],
    ["2021/Musica-2021.pdf", 28, "Exame de Admissão UEM — Prova Escrita de Música 2021", 2021, null],
    ["2021/Teatro-2021.pdf", 30, "Exame de Admissão UEM — Prova Escrita de Teatro 2021", 2021, null],
    ["2022/Musica.pdf", 28, "Exame de Admissão UEM — Prova Escrita de Música 2022", 2022, null],
    ["2022/Teatro.pdf", 30, "Exame de Admissão UEM — Prova Escrita de Teatro 2022", 2022, null],
    ["2022/Inquerito.pdf", 26, "Exame de Admissão UEM — Inquérito Sociolinguístico 2022", 2022, null]
];

// -------------------------------------------------
// LEITURA DAS RESOLUÇÕES PASSEI
//
// Formato:
//   "Pergunta 1" / "Resposta: D"
//   "Pergunta 2Resposta: C"   (número e resposta na
//   mesma linha)
//   e ainda a tabela "1 · D2 · C3 · C..." no início.
// -------------------------------------------------

const parsePasseiAnswers = (text) => {

    const answers = {};
    const table = {};
    let current = null;

    const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);

    for (const line of lines) {

        const both = line.match(/Pergunta\s+([0-9]{1,3})\s*Resposta\s*:\s*([A-E])\b/i);
        if (both) {
            answers[Number(both[1])] = both[2].toUpperCase();
            current = Number(both[1]);
            continue;
        }

        const header = line.match(/Pergunta\s+([0-9]{1,3})\b/i);
        if (header) {
            current = Number(header[1]);
            continue;
        }

        const resposta = line.match(/Resposta\s*:\s*([A-E])\b/i);
        if (resposta && current) {
            if (!answers[current]) {
                answers[current] = resposta[1].toUpperCase();
            }
            continue;
        }

        // tabela "1 · D2 · C3 · C..."
        for (const m of line.matchAll(/([0-9]{1,3})\s*·\s*([A-E])(?![A-Za-z])/g)) {
            table[Number(m[1])] = m[2].toUpperCase();
        }
    }

    // completa com a tabela (só onde falta)
    for (const [n, letter] of Object.entries(table)) {
        if (!answers[n]) answers[n] = letter;
    }

    return answers;
};

const slug = (text) =>
    text.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
        .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

const coverTotal = (text) => {
    const m = text.match(/N[ºo°]\s*Quest[õo]es\s*:\s*([0-9]{1,3})/i);
    return m ? Number(m[1]) : null;
};

const ensureTopic = async (exam) => {
    const name = exam.title;
    const [topic] = await Topic.findOrCreate({
        where: { subject_id: exam.subject_id, name },
        defaults: {
            subject_id: exam.subject_id,
            name,
            slug: slug(name),
            status: true
        }
    });
    return topic;
};

const readiness = async (exam) => {
    const expected = Number(exam.total_questions);
    if (!Number.isInteger(expected) || expected < 1) {
        return { ready: false, reason: "total de questões inválido" };
    }

    const questions = await ExtractedQuestion.findAll({
        where: { exam_id: exam.id },
        include: [{ model: ExtractedQuestionOption, as: "options" }]
    });

    if (questions.length !== expected) {
        return { ready: false, reason: `${questions.length}/${expected} questões extraídas` };
    }

    for (let i = 0; i < expected; i++) {
        const q = questions.find((item) => Number(item.question_number) === i + 1);
        if (!q) return { ready: false, reason: `falta a questão ${i + 1}` };
        if (!q.statement || !q.statement.trim()) {
            return { ready: false, reason: `enunciado vazio na questão ${i + 1}` };
        }
        if ((q.options || []).length < 2) {
            return { ready: false, reason: `alternativas insuficientes na questão ${i + 1}` };
        }
        if ((q.options || []).filter((o) => o.is_correct === true).length !== 1) {
            return { ready: false, reason: `resposta por confirmar na questão ${i + 1}` };
        }
    }

    return { ready: true };
};

// main
if (!fs.existsSync(UPDIR)) fs.mkdirSync(UPDIR, { recursive: true });

const summary = [];

for (const [rel, subjectId, title, year, keyRel] of ENTRIES) {

    const srcPath = path.join(SRC, rel);
    const report = { title, year, questions: 0, answers: 0, approved: 0, status: null, note: "" };

    console.log(`\n=== ${title}`);

    if (!fs.existsSync(srcPath)) {
        console.log("  FALTA O PDF:", srcPath);
        report.status = "erro";
        report.note = "PDF em falta";
        summary.push(report);
        continue;
    }

    const existing = await Exam.findOne({ where: { title } });

    if (existing) {
        console.log(`  já existe (exam ${existing.id}, [${existing.status}]) — saltado`);
        report.status = existing.status;
        report.note = "já existia";
        summary.push(report);
        continue;
    }

    const { text } = await PdfExtractionService.readPdf(srcPath);

    console.log(`  extração prévia: ${PdfExtractionService.extractQuestions(text).length} questões`);

    if (!APPLY) {
        report.status = "dry-run";
        summary.push(report);
        continue;
    }

    try {
        const exam = await Exam.create({
            university_id: UNIVERSITY_UEM,
            subject_id: subjectId,
            title,
            year,
            exam_type: "admission",
            total_questions: 0,
            status: "draft"
        });

        // ---------- documento do enunciado ----------
        const stamp = Date.now();
        const fileName = `${stamp}-${slug(title)}.pdf`;
        const destPath = path.join(UPDIR, fileName);
        fs.copyFileSync(srcPath, destPath);

        const document = await ExamDocument.create({
            exam_id: exam.id,
            file_name: fileName,
            original_name: path.basename(rel),
            file_path: path.relative(process.cwd(), destPath).split(path.sep).join("/"),
            file_type: "application/pdf",
            file_size: fs.statSync(destPath).size,
            document_type: "exam",
            status: "uploaded"
        });

        const job = await ExamExtractionJob.create({
            exam_document_id: document.id,
            status: "processing",
            processed_pages: 0,
            total_questions: 0,
            started_at: new Date()
        });

        let total = 0;
        try {
            total = await ExamExtractionService.runExtraction(job, exam, document);
            await job.update({ status: "completed", total_questions: total, completed_at: new Date() });
        } catch (error) {
            await job.update({ status: "failed", error_message: error.message, completed_at: new Date() });
            await document.update({ status: "failed" });
            console.log("  extração falhou:", error.message);
            await exam.update({ status: "review" });
            report.status = "review";
            report.note = `extração falhou: ${error.message}`;
            summary.push(report);
            continue;
        }

        const expected = coverTotal(text) ?? total;

        await exam.update({
            status: "review",
            total_questions: expected,
            total_marks: expected
        });

        report.questions = total;
        console.log(`  ${total} questões extraídas (capa: ${expected})`);

        // ---------- resolução (answer_key) ----------
        let answers = {};

        if (keyRel) {
            const keyPath = path.join(SRC, keyRel);

            if (fs.existsSync(keyPath)) {
                const keyPdf = await PdfExtractionService.readPdf(keyPath);
                answers = parsePasseiAnswers(keyPdf.text);

                const keyName = `${stamp}-${slug(title)}-resolucao.pdf`;
                const keyDest = path.join(UPDIR, keyName);
                fs.copyFileSync(keyPath, keyDest);

                await ExamDocument.create({
                    exam_id: exam.id,
                    file_name: keyName,
                    original_name: path.basename(keyRel),
                    file_path: path.relative(process.cwd(), keyDest).split(path.sep).join("/"),
                    file_type: "application/pdf",
                    file_size: fs.statSync(keyDest).size,
                    pages: keyPdf.pages,
                    document_type: "answer_key",
                    parsed_answers: JSON.stringify(answers),
                    status: "processed"
                });

                const questions = await ExtractedQuestion.findAll({
                    where: { exam_id: exam.id },
                    include: [{ model: ExtractedQuestionOption, as: "options" }]
                });

                let applied = 0;
                for (const question of questions) {
                    const letter = answers[String(question.question_number)];
                    if (!letter) continue;

                    const target = (question.options || []).find(
                        (option) => String(option.option_letter).toUpperCase() === letter
                    );
                    if (!target) continue;

                    for (const option of question.options) {
                        const value = option.id === target.id;
                        if (option.is_correct !== value) {
                            option.is_correct = value;
                            await option.save();
                        }
                    }
                    applied++;
                }

                report.answers = Object.keys(answers).length;
                console.log(`  resolução: ${report.answers} respostas lidas, ${applied} aplicadas`);
            } else {
                console.log("  resolução em falta:", keyRel);
            }
        }

        // ---------- aprovação ----------
        const topic = await ensureTopic(exam);

        const pending = await ExtractedQuestion.findAll({
            where: { exam_id: exam.id },
            include: [{ model: ExtractedQuestionOption, as: "options" }],
            order: [["question_number", "ASC"]]
        });

        let approved = 0;
        for (const question of pending) {
            if (question.topic_id !== topic.id) {
                await question.update({ topic_id: topic.id });
            }
            const correct = (question.options || []).filter((o) => o.is_correct === true);
            if (correct.length !== 1) continue;
            try {
                await ExtractedQuestionService.approve(question.id);
                approved++;
            } catch (error) {
                console.log(`  aprovação falhou (q${question.question_number}):`, error.message);
            }
        }
        report.approved = approved;

        // A aprovação recalcula total_questions a partir das
        // questões aprovadas; repõe-se o total REAL da prova
        // (senão um exame incompleto parecia completo).
        await exam.update({
            total_questions: expected,
            total_marks: expected,
            status: "review"
        });
        await exam.reload();

        // ---------- publicação ----------
        const state = await readiness(exam);
        if (state.ready) {
            const count = await ExamQuestion.count({ where: { exam_id: exam.id } });
            if (count === Number(exam.total_questions)) {
                await ExamService.publish(exam.id);
                report.status = "published";
                console.log(`  PUBLICADO (${count} questões)`);
            } else {
                await exam.update({ status: "review" });
                report.status = "review";
                report.note = `${count}/${exam.total_questions} aprovadas`;
                console.log("  fica em revisão:", report.note);
            }
        } else {
            await exam.update({ status: "review" });
            report.status = "review";
            report.note = state.reason;
            console.log("  fica em revisão:", state.reason);
        }

    } catch (error) {
        console.log("  ERRO:", error.message);
        report.status = "erro";
        report.note = error.message;
    }

    summary.push(report);
}

console.log("\n========== RESUMO ==========");
let pub = 0, rev = 0, skip = 0, err = 0;

for (const r of summary) {
    const tag = r.status === "published" ? "PUBLICADO"
        : r.status === "review" ? "REVISÃO"
            : r.status === "erro" ? "ERRO"
                : r.status === "dry-run" ? "DRY-RUN"
                    : "JÁ EXISTIA";

    if (r.status === "published") pub++;
    else if (r.status === "review") rev++;
    else if (r.status === "erro") err++;
    else skip++;

    console.log(`${tag.padEnd(11)} ${String(r.year).padEnd(5)} ${r.title} | q=${r.questions} resp=${r.answers} aprov=${r.approved} ${r.note ? "| " + r.note : ""}`);
}

console.log(`\n${summary.length} exames: ${pub} publicados, ${rev} em revisão, ${skip} já existiam/dry-run, ${err} erros`);

await sequelize.close();
process.exit(err ? 1 : 0);
