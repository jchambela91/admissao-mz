// =====================================================
// IMPORTAÇÃO EM LOTE — EXAMES DE ADMISSÃO UEM 2025
//
// Cria os exames, sobe o PDF do enunciado e corre a
// extração de questões (job assíncrono), um a um.
//
// O gabarito (answer_key) NÃO é tratado aqui: quando
// as brochuras de respostas forem subidas, refaz-se a
// extração de cada exame para aplicar applyAnswerKey.
//
// Uso:  node scripts/import_exams_2025.mjs
// =====================================

import "dotenv/config";
import fs from "fs";
import path from "path";
import jwt from "jsonwebtoken";

const BASE = "http://localhost:3000/api";

const DIR =
    "D:\\Admissao MZ\\Exames\\Admissao2025-UEM" +
    "\\Selecionados para respostas";

// Disciplinas gerais (é assim que o aluno pesquisa):
// Matemática=1, Física=2, Biologia=33, Química=34
const EXAMS = [
    ["Matematica-I-2025-UEM.pdf", 1, "Exame de Admissão UEM — Matemática I 2025"],
    ["Matematica-II-2025-UEM.pdf", 1, "Exame de Admissão UEM — Matemática II 2025"],
    ["Matematica-III-2025-UEM.pdf", 1, "Exame de Admissão UEM — Matemática III 2025"],
    ["Fisica-I-2025-UEM.pdf", 2, "Exame de Admissão UEM — Física I 2025"],
    ["Fisica-II-2025-UEM.pdf", 2, "Exame de Admissão UEM — Física II 2025"],
    ["UEM-Biologia-2025-I.pdf", 33, "Exame de Admissão UEM — Biologia I 2025"],
    ["UEM-Biologia-2025-II.pdf", 33, "Exame de Admissão UEM — Biologia II 2025"],
    ["UEM-Biologia-2025-III.pdf", 33, "Exame de Admissão UEM — Biologia III 2025"],
    ["UEM-Quimica-2025-I.pdf", 34, "Exame de Admissão UEM — Química I 2025"],
    ["UEM-Quimica-2025-II.pdf", 34, "Exame de Admissão UEM — Química II 2025"]
];

const token = jwt.sign(
    { id: 1, role_id: 1 },
    process.env.JWT_SECRET,
    { expiresIn: "2h" }
);

const auth = { Authorization: `Bearer ${token}` };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const results = [];

for (const [file, subjectId, title] of EXAMS) {

    const filePath = path.join(DIR, file);
    console.log(`\n=== ${title}`);

    if (!fs.existsSync(filePath)) {
        console.log("  FICHEIRO EM FALTA:", filePath);
        results.push({ title, error: "ficheiro em falta" });
        continue;
    }

    try {

        // ------------------------------------------
        // 1. CRIAR EXAME
        // ------------------------------------------
        const r1 = await fetch(`${BASE}/exams`, {
            method: "POST",
            headers: { ...auth, "Content-Type": "application/json" },
            body: JSON.stringify({
                university_id: 1,
                subject_id: subjectId,
                title,
                year: 2025,
                exam_type: "admission"
            })
        });
        const j1 = await r1.json();

        if (!j1.success) {
            console.log("  ERRO ao criar:", j1.message);
            results.push({ title, error: j1.message });
            continue;
        }

        const examId = j1.exam.id;
        console.log("  exame id:", examId);

        // ------------------------------------------
        // 2. SUBIR ENUNCIADO
        // ------------------------------------------
        const buf = fs.readFileSync(filePath);
        const fd = new FormData();
        fd.append(
            "document",
            new Blob([buf], { type: "application/pdf" }),
            file
        );
        fd.append("document_type", "exam");

        const r2 = await fetch(
            `${BASE}/exams/${examId}/documents`,
            { method: "POST", headers: auth, body: fd }
        );
        const j2 = await r2.json();

        if (!j2.success) {
            console.log("  ERRO no upload:", j2.message);
            results.push({ title, examId, error: j2.message });
            continue;
        }

        const docId = j2.document.id;
        console.log("  documento id:", docId);

        // ------------------------------------------
        // 3. INICIAR EXTRAÇÃO
        // ------------------------------------------
        const r3 = await fetch(
            `${BASE}/extraction/exams/${examId}/extract`,
            {
                method: "POST",
                headers: { ...auth, "Content-Type": "application/json" },
                body: JSON.stringify({ document_id: docId })
            }
        );
        const j3 = await r3.json();

        if (!j3.success) {
            console.log("  ERRO na extração:", j3.message);
            results.push({ title, examId, error: j3.message });
            continue;
        }

        const jobId = j3.job.id;
        console.log("  job:", jobId, "- a extrair...");

        // ------------------------------------------
        // 4. POLL ATÉ COMPLETED / FAILED
        // ------------------------------------------
        let job = null;

        for (let i = 0; i < 150; i++) {
            await sleep(1500);

            const r4 = await fetch(
                `${BASE}/extraction/jobs/${jobId}`,
                { headers: auth }
            );
            const j4 = await r4.json();
            job = j4.job;

            if (!job) break;

            if (
                job.status === "completed" ||
                job.status === "failed"
            ) {
                break;
            }
        }

        if (!job) {
            console.log("  ERRO: job não encontrado");
            results.push({ title, examId, error: "job não encontrado" });
            continue;
        }

        if (job.status === "failed") {
            console.log("  EXTRAÇÃO FALHOU:", job.error_message);
            results.push({
                title, examId,
                error: job.error_message
            });
            continue;
        }

        console.log(
            `  OK: ${job.total_questions} questões extraídas`
        );

        results.push({
            title,
            examId,
            questions: job.total_questions
        });

    } catch (error) {
        console.log("  ERRO:", error.message);
        results.push({ title, error: error.message });
    }

}

// =====================================
// RESUMO
// =====================================

console.log("\n========== RESUMO ==========");
let failed = 0;

for (const item of results) {
    if (item.error) {
        failed++;
        console.log(` FALHOU  ${item.title}: ${item.error}`);
    } else {
        console.log(
            ` OK      ${item.title}: ${item.questions} questões (exam ${item.examId})`
        );
    }
}

console.log(
    `\n${results.length - failed}/${results.length} exames importados`
);

process.exit(failed > 0 ? 1 : 0);
