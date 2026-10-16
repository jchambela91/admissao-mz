import "dotenv/config";
import jwt from "jsonwebtoken";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BASE = "http://localhost:3000/api";
const SUBJECT = 2;

// Le os IDs reais criados pelo _test_admin.mjs
const { pdfId, linkId } = JSON.parse(
    fs.readFileSync(path.join(__dirname, "_test_ids.json"), "utf8")
);

// aluno 1 e um segundo aluno (para testar isolamento)
const tokA = jwt.sign({ id: 1, type: "client" }, process.env.JWT_SECRET, { expiresIn: "1h" });
const tokB = jwt.sign({ id: 2, type: "client" }, process.env.JWT_SECRET, { expiresIn: "1h" });

const A = { Authorization: `Bearer ${tokA}` };
const B = { Authorization: `Bearer ${tokB}` };

const show = (l, s, b) => console.log(`\n--- ${l} -> ${s}\n${typeof b === "string" ? b : JSON.stringify(b)}`);

// 1. lista de materiais (aluno A)
const r1 = await fetch(`${BASE}/study-material/subject/${SUBJECT}/list`, { headers: A });
const b1 = await r1.json();
show("LIST (aluno A)", r1.status, b1.materials?.map(m => ({ id: m.id, type: m.type, opened: m.opened, file_url: m.file_url })));

// 2. progresso inicial
const r2 = await fetch(`${BASE}/study-material/subject/${SUBJECT}/progress`, { headers: A });
show("PROGRESS inicial (aluno A)", r2.status, await r2.json());

// 3. abrir material PDF
const r3 = await fetch(`${BASE}/study-material/${pdfId}/open`, { method: "POST", headers: A });
show(`OPEN material ${pdfId} (PDF, aluno A)`, r3.status, await r3.json());

// 4. abrir de novo (idempotente — nao deve duplicar)
const r3b = await fetch(`${BASE}/study-material/${pdfId}/open`, { method: "POST", headers: A });
show(`OPEN material ${pdfId} again (idempotente)`, r3b.status, await r3b.json());

// 5. abrir link
const r4 = await fetch(`${BASE}/study-material/${linkId}/open`, { method: "POST", headers: A });
show(`OPEN material ${linkId} (link, aluno A)`, r4.status, await r4.json());

// 6. progresso final (esperado 2/2 = 100%)
const r5 = await fetch(`${BASE}/study-material/subject/${SUBJECT}/progress`, { headers: A });
show("PROGRESS final (aluno A)", r5.status, await r5.json());

// 7. download do PDF — deve ser 200 com %PDF
const r6 = await fetch(`${BASE}/study-material/${pdfId}/file`, { headers: A });
const buf = Buffer.from(await r6.arrayBuffer());
show(`DOWNLOAD material ${pdfId} (aluno A)`, r6.status, `bytes=${buf.length} magic=${buf.slice(0, 5).toString()} type=${r6.headers.get("content-type")}`);

// 8. download do link — nao tem ficheiro, deve dar 400/404
const r7 = await fetch(`${BASE}/study-material/${linkId}/file`, { headers: A });
show(`DOWNLOAD material ${linkId} (link, sem ficheiro)`, r7.status, await r7.json());

// 9. isolamento: aluno B (id 2) nao abriu nada -> progresso 0
const r8 = await fetch(`${BASE}/study-material/subject/${SUBJECT}/progress`, { headers: B });
show("PROGRESS (aluno B, isolado)", r8.status, await r8.json());

const r9 = await fetch(`${BASE}/study-material/subject/${SUBJECT}/list`, { headers: B });
const b9 = await r9.json();
show("LIST (aluno B, opened deve ser false)", r9.status, b9.materials?.map(m => ({ id: m.id, opened: m.opened })));

// 10. sem token -> 401
const r10 = await fetch(`${BASE}/study-material/subject/${SUBJECT}/list`);
show("LIST sem token", r10.status, "esperado 401");

process.exit(0);
