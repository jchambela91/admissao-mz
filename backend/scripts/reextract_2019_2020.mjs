// =====================================================
// RE-EXTRAÇÃO — EXAMES 2019/2020 (parser corrigido)
//
// O parser de alternativas perdia B e D em linhas
// "A. B. C. D. E." (bug do \s+ consumir o delimitador).
// Depois de corrigido, re-extraímos as 5 questões com o
// mesmo documento de enunciado e reaplicamos as
// respostas da brochura.
//
// Uso:  node scripts/reextract_2019_2020.mjs
// =====================================

import "dotenv/config";
import jwt from "jsonwebtoken";

const BASE = "http://localhost:3000/api";

const EXAMS = [16, 17, 18, 19, 20];

const token = jwt.sign(
    { id: 1, role_id: 1 },
    process.env.JWT_SECRET,
    { expiresIn: "4h" }
);

const auth = { Authorization: `Bearer ${token}` };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

let failed = 0;

for (const examId of EXAMS) {

    console.log(`\n=== exam ${examId}`);

    // Documento de enunciado actual
    const docsRes = await fetch(
        `${BASE}/exams/${examId}/documents`,
        { headers: auth }
    );
    const docs = (await docsRes.json()).documents || [];
    const doc = docs.find(d => d.document_type === "exam");

    if (!doc) {
        console.log("  SEM DOCUMENTO — salto");
        failed++;
        continue;
    }

    const r1 = await fetch(
        `${BASE}/extraction/exams/${examId}/extract`,
        {
            method: "POST",
            headers: {
                ...auth,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ document_id: doc.id })
        }
    );
    const j1 = await r1.json();

    if (!j1.success) {
        console.log(`  ERRO na extração: ${j1.message}`);
        failed++;
        continue;
    }

    const jobId = j1.job.id;
    let job = null;

    for (let i = 0; i < 200; i++) {
        await sleep(1500);
        const r2 = await fetch(
            `${BASE}/extraction/jobs/${jobId}`,
            { headers: auth }
        );
        job = (await r2.json()).job;
        if (!job ||
            job.status === "completed" ||
            job.status === "failed") {
            break;
        }
    }

    if (!job || job.status !== "completed") {
        console.log(
            `  EXTRAÇÃO FALHOU: ${job?.error_message || "sem job"}`
        );
        failed++;
        continue;
    }

    console.log(`  OK: ${job.total_questions} questões`);
}

console.log(
    failed
        ? `\n${failed} exames com falha`
        : "\nRe-extração concluída (5/5)"
);

process.exit(failed ? 1 : 0);
