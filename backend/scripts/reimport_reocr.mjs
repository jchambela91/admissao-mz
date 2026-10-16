// =====================================================
// RE-IMPORTAÇÃO DOS PDFs RE-OCR
//
// Os 10 exames UEM 2025 já existem (criados por
// import_exams_2025.mjs) com os PDFs originais
// (OCR corrompido). Este script:
//
//   1. Sobe o PDF re-OCR (pasta reocr/) como novo
//      documento de enunciado de cada exame
//   2. Corre a extração de novo (limpa as questões
//      extraídas antigas automaticamente)
//
// Uso:  node scripts/reimport_reocr.mjs
// =====================================

import "dotenv/config";
import fs from "fs";
import path from "path";
import jwt from "jsonwebtoken";

const BASE = "http://localhost:3000/api";

const REOCR_DIR =
    "D:\\Admissao MZ\\Exames\\Admissao2025-UEM" +
    "\\Selecionados para respostas\\reocr";

// título do exame -> ficheiro re-OCR
const MAP = [
    ["Exame de Admissão UEM — Matemática I 2025", "Matematica-I-2025-UEM.pdf"],
    ["Exame de Admissão UEM — Matemática II 2025", "Matematica-II-2025-UEM.pdf"],
    ["Exame de Admissão UEM — Matemática III 2025", "Matematica-III-2025-UEM.pdf"],
    ["Exame de Admissão UEM — Física I 2025", "Fisica-I-2025-UEM.pdf"],
    ["Exame de Admissão UEM — Física II 2025", "Fisica-II-2025-UEM.pdf"],
    ["Exame de Admissão UEM — Biologia I 2025", "UEM-Biologia-2025-I.pdf"],
    ["Exame de Admissão UEM — Biologia II 2025", "UEM-Biologia-2025-II.pdf"],
    ["Exame de Admissão UEM — Biologia III 2025", "UEM-Biologia-2025-III.pdf"],
    ["Exame de Admissão UEM — Química I 2025", "UEM-Quimica-2025-I.pdf"],
    ["Exame de Admissão UEM — Química II 2025", "UEM-Quimica-2025-II.pdf"]
];

const token = jwt.sign(
    { id: 1, role_id: 1 },
    process.env.JWT_SECRET,
    { expiresIn: "2h" }
);

const auth = { Authorization: `Bearer ${token}` };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// 1. Mapear título -> exam id
const examsRes = await fetch(`${BASE}/exams`, { headers: auth });
const exams = (await examsRes.json()).exams || [];

const byTitle = new Map(
    exams.map(exam => [exam.title, exam.id])
);

const results = [];

for (const [title, file] of MAP) {

    const examId = byTitle.get(title);
    console.log(`\n=== ${title} (exam ${examId ?? "?"})`);

    if (!examId) {
        console.log("  EXAME NÃO ENCONTRADO");
        results.push({ title, error: "exame não encontrado" });
        continue;
    }

    const filePath = path.join(REOCR_DIR, file);

    if (!fs.existsSync(filePath)) {
        console.log("  FICHEIRO EM FALTA:", filePath);
        results.push({ title, error: "ficheiro em falta" });
        continue;
    }

    try {

        // ------------------------------------------
        // 2. UPLOAD DO PDF RE-OCR (enunciado)
        // ------------------------------------------
        const buf = fs.readFileSync(filePath);
        const fd = new FormData();
        fd.append(
            "document",
            new Blob([buf], { type: "application/pdf" }),
            file
        );
        fd.append("document_type", "exam");

        const r1 = await fetch(
            `${BASE}/exams/${examId}/documents`,
            { method: "POST", headers: auth, body: fd }
        );
        const j1 = await r1.json();

        if (!j1.success) {
            console.log("  ERRO no upload:", j1.message);
            results.push({ title, error: j1.message });
            continue;
        }

        const docId = j1.document.id;
        console.log("  documento:", docId);

        // ------------------------------------------
        // 3. EXTRAÇÃO (limpa as antigas)
        // ------------------------------------------
        const r2 = await fetch(
            `${BASE}/extraction/exams/${examId}/extract`,
            {
                method: "POST",
                headers: {
                    ...auth,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ document_id: docId })
            }
        );
        const j2 = await r2.json();

        if (!j2.success) {
            console.log("  ERRO na extração:", j2.message);
            results.push({ title, error: j2.message });
            continue;
        }

        const jobId = j2.job.id;
        let job = null;

        for (let i = 0; i < 150; i++) {
            await sleep(1500);

            const r3 = await fetch(
                `${BASE}/extraction/jobs/${jobId}`,
                { headers: auth }
            );
            job = (await r3.json()).job;

            if (!job) break;

            if (
                job.status === "completed" ||
                job.status === "failed"
            ) {
                break;
            }
        }

        if (!job || job.status === "failed") {
            const msg =
                job?.error_message || "job não encontrado";
            console.log("  EXTRAÇÃO FALHOU:", msg);
            results.push({ title, error: msg });
            continue;
        }

        console.log(
            `  OK: ${job.total_questions} questões`
        );
        results.push({
            title,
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
let total = 0;

for (const item of results) {
    if (item.error) {
        failed++;
        console.log(` FALHOU  ${item.title}: ${item.error}`);
    } else {
        total += item.questions;
        console.log(
            ` OK      ${item.title}: ${item.questions} questões`
        );
    }
}

console.log(
    `\n${results.length - failed}/${results.length} exames, ` +
    `${total} questões extraídas no total`
);

process.exit(failed > 0 ? 1 : 0);
