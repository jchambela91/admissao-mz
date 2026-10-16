// =====================================================
// IMPORTAÇÃO EM LOTE — EXAMES UEM 2019 / 2020
//
// Lê os PDFs de D:\Admissao MZ\Exames, cria o exame,
// sobe o enunciado e corre a extração de questões.
// Idempotente: se já existir um exame com o mesmo
// título, salta a criação e apenas garante documento
// + extração.
//
// Biologia 2019 JÁ EXISTE (exam id 5) — fica intacto.
//
// Disciplinas gerais (é assim que o aluno pesquisa):
// Matemática=1, Física=2, Química=34
//
// Uso:  node scripts/import_exams_2019_2020.mjs
// =====================================

import "dotenv/config";
import fs from "fs";
import path from "path";
import jwt from "jsonwebtoken";

const BASE = "http://localhost:3000/api";
const DIR = String.raw`D:\Admissao MZ\Exames`;

// [ficheiro, subject_id, título do exame, year]
const EXAMS = [
    ["Quimica_2019.pdf", 34, "Exame de Admissão UEM — Química 2019", 2019],
    ["Fisica_2019.pdf", 2, "Exame de Admissão UEM — Física 2019", 2019],
    ["Matematica_2019.pdf", 1, "Exame de Admissão UEM — Matemática 2019", 2019],
    ["Matematica_2020_A.pdf", 1, "Exame de Admissão UEM — Matemática I 2020", 2020],
    ["Matematica_2020_B.pdf", 1, "Exame de Admissão UEM — Matemática II 2020", 2020]
];

const token = jwt.sign(
    { id: 1, role_id: 1 },
    process.env.JWT_SECRET,
    { expiresIn: "4h" }
);

const auth = { Authorization: `Bearer ${token}` };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// Mapa título -> exam id (para idempotência)
const examsRes = await fetch(`${BASE}/exams`, { headers: auth });
const examsList = (await examsRes.json()).exams || [];
const byTitle = new Map(examsList.map(e => [e.title, e.id]));

const results = [];

for (const [file, subjectId, title, year] of EXAMS) {

    const filePath = path.join(DIR, file);
    console.log(`\n=== ${title}`);

    if (!fs.existsSync(filePath)) {
        console.log("  FICHEIRO EM FALTA:", filePath);
        results.push({ title, error: "ficheiro em falta" });
        continue;
    }

    try {

        // ------------------------------------------
        // 1. CRIAR EXAME (ou reaproveitar)
        // ------------------------------------------
        let examId = byTitle.get(title);

        if (examId) {
            console.log(`  já existe: exam id ${examId}`);
        } else {
            const r1 = await fetch(`${BASE}/exams`, {
                method: "POST",
                headers: { ...auth, "Content-Type": "application/json" },
                body: JSON.stringify({
                    university_id: 1,
                    subject_id: subjectId,
                    title,
                    year,
                    exam_type: "admission"
                })
            });
            const j1 = await r1.json();

            if (!j1.success) {
                console.log("  ERRO ao criar:", j1.message);
                results.push({ title, error: j1.message });
                continue;
            }

            examId = j1.exam.id;
            console.log("  exame id:", examId);
        }

        // ------------------------------------------
        // 2. SUBIR ENUNCIADO (se não houver doc "exam")
        // ------------------------------------------
        const docsRes = await fetch(
            `${BASE}/exams/${examId}/documents`,
            { headers: auth }
        );
        const docs = (await docsRes.json()).documents || [];
        let docId = docs.find(d => d.document_type === "exam")?.id;

        if (docId) {
            console.log(`  documento já existe: ${docId}`);
        } else {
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

            docId = j2.document.id;
            console.log("  documento id:", docId);
        }

        // ------------------------------------------
        // 3. EXTRAÇÃO (só se não houver questões)
        // ------------------------------------------
        const qRes = await fetch(
            `${BASE}/extraction/exams/${examId}/questions`,
            { headers: auth }
        );
        const existing = (await qRes.json()).questions || [];

        if (existing.length > 0) {
            console.log(
                `  já tem ${existing.length} questões — extração saltada`
            );
            results.push({
                title, examId,
                questions: existing.length, skipped: true
            });
            continue;
        }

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

        for (let i = 0; i < 200; i++) {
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
            title, examId,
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

for (const r of results) {
    if (r.error) {
        failed++;
        console.log(`  FALHOU ${r.title}: ${r.error}`);
    } else {
        console.log(
            `  OK ${r.title}: exam ${r.examId}, ` +
            `${r.questions} questões` +
            (r.skipped ? " (já existia)" : "")
        );
    }
}

console.log(
    failed
        ? `\n${failed} falha(s).`
        : "\nTodos importados com sucesso."
);

process.exit(failed ? 1 : 0);
