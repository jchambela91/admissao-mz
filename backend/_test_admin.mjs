import "dotenv/config";
import jwt from "jsonwebtoken";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BASE = "http://localhost:3000/api";

const adminToken = jwt.sign(
    { id: 1, role_id: 1 },
    process.env.JWT_SECRET,
    { expiresIn: "1h" }
);

const H = { Authorization: `Bearer ${adminToken}` };

const log = (label, status, body) =>
    console.log(`\n--- ${label} -> ${status}\n${typeof body === "string" ? body : JSON.stringify(body)}`);

// 1. criar material PDF (multipart)
const pdfPath = path.join(__dirname, "_test-material.pdf");
const fd = new FormData();
fd.append("title", "Introducao a Cinematica");
fd.append("description", "Aula 1 de Fisica");
fd.append("subject_id", "2");
fd.append("topic_id", "5");
fd.append("status", "active");
fd.append("file", new Blob([fs.readFileSync(pdfPath)], { type: "application/pdf" }), "teste.pdf");

const r1 = await fetch(`${BASE}/study-material`, { method: "POST", headers: H, body: fd });
const b1 = await r1.json();
log("POST /study-material (PDF)", r1.status, b1);

// 2. criar material LINK
const r2 = await fetch(`${BASE}/study-material`, {
    method: "POST",
    headers: { ...H, "Content-Type": "application/json" },
    body: JSON.stringify({
        title: "Video: Lancamento oblíquo",
        subject_id: 2,
        topic_id: 5,
        external_url: "https://www.youtube.com/watch?v=teste"
    })
});
const b2 = await r2.json();
log("POST /study-material (LINK)", r2.status, b2);

// 3. listar admin (subject 2)
const r3 = await fetch(`${BASE}/study-material?subject_id=2`, { headers: H });
const b3 = await r3.json();
log("GET /study-material?subject_id=2", r3.status, `count=${b3.materials?.length} ids=${b3.materials?.map(m => m.id).join(",")}`);

// guarda ids para o teste do aluno
fs.writeFileSync("_test_ids.json", JSON.stringify({
    pdfId: b1.material?.id,
    linkId: b2.material?.id
}));

process.exit(0);
