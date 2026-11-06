// =====================================================
// RECONCILIAÇÃO — "D:\Admissao MZ\Exames UP" vs base
//
// Não importa nada. Só explica, ficheiro a ficheiro,
// porque cada PDF entrou ou não na base:
//   A  resolução / correcção (não é enunciado)
//   B  inventário (não é exame)
//   C  cópia exacta de outro PDF da pasta (md5)
//   D  enunciado cujo exame (disciplina+ano) já está na base
//   E  enunciado sem exame na base (extracção incompleta / ilegível)
//
// Uso: node scripts/recon_up_folder.mjs
// =====================================

import fs from "fs";
import path from "path";
import crypto from "crypto";
import pdfParse from "pdf-parse/lib/pdf-parse.js";

const ROOT = String.raw`D:\Admissao MZ\Exames UP`;
const OUT_CSV = ".scratch/up-file-recon.csv";

const SUBJECTS = {
    biologia: "Biologia",
    "biologia i": "Biologia-I",
    "biologia ii": "Biologia-II",
    quimica: "Química",
    fisica: "Física",
    geografia: "Geografia",
    historia: "História",
    filosofia: "Filosofia",
    filosofica: "Filosofia",
    frances: "Francês",
    ingles: "Inglês",
    ingl: "Inglês",
    desenho: "Desenho",
    matematica: "Matemática",
    "aptidao em desenho": "Aptidão em Desenho",
    portugues: "Português",
    "portugues i": "Português-I",
    "portugues ii": "Português-II"
};

const normalize = (value) => String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[_\-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const parseName = (fileName) => {

    const base = fileName
        .replace(/\.pdf$/i, "")
        .replace(/\s+/g, " ")
        .trim();

    if (/resolucao|correc/i.test(base)) {
        return { kind: "answers", subject: null, year: null };
    }

    if (/^00_/i.test(base)) {
        return { kind: "inventory", subject: null, year: null };
    }

    if (/ensino_superior_up/i.test(base)) {
        const parts = base.split("_").filter(Boolean);
        const yearIndex = parts.findIndex((part) => /^(19|20)\d{2}$/.test(part));
        if (yearIndex < 4) return null;
        return {
            kind: "exam",
            subject: normalize(parts.slice(4, yearIndex).join(" ")),
            year: Number(parts[yearIndex])
        };
    }

    const dashed = base.match(/^([a-zçãéêóíú]+)-((?:19|20)\d{2})-(enunciado|resolucao)/i);
    if (dashed) {
        if (/resolucao/i.test(dashed[3])) return { kind: "answers", subject: null, year: null };
        return { kind: "exam", subject: normalize(dashed[1]), year: Number(dashed[2]) };
    }

    const plain = base.match(/^([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ 0-9]*?)[\s_]*((?:19|20)\d{2})(?:\s*-\s*\d+)?$/);
    if (plain) {
        let name = normalize(plain[1]);
        const serie = name.match(/^([a-z]+)\s*2$/);
        if (serie) name = `${serie[1]} ii`;
        return { kind: "exam", subject: name, year: Number(plain[2]) };
    }

    return null;
};

// --- base: exames UP existentes -----------------------

import "dotenv/config";
import { sequelize, Exam, Subject } from "../src/models/index.js";

const subjects = await Subject.findAll();
const byName = new Map(subjects.map((s) => [normalize(s.name), s]));
const exams = await Exam.findAll({ where: { university_id: 6 }, raw: true });
const examByKey = new Map();
for (const exam of exams) {
    const subject = subjects.find((s) => Number(s.id) === Number(exam.subject_id));
    examByKey.set(`${normalize(subject?.name)}|${exam.year}`, exam);
}

// --- ficheiros ----------------------------------------

const files = [];
const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) { walk(full); continue; }
        if (!/\.pdf$/i.test(entry.name)) continue;
        files.push(full);
    }
};
walk(ROOT);

const rows = [];
const seenHash = new Map();

for (const file of files.sort()) {

    const fileName = path.basename(file);
    const rel = path.relative(ROOT, file).split(path.sep).join("/");
    const hash = crypto.createHash("md5").update(fs.readFileSync(file)).digest("hex");
    const meta = parseName(fileName);

    let category;
    let detail = "";
    let textChars = null;
    let pages = null;

    if (!meta) {
        category = "E";
        detail = "nome fora do padrão";
    } else if (meta.kind === "answers") {
        category = "A";
        detail = "resolução/correcção";
    } else if (meta.kind === "inventory") {
        category = "B";
        detail = "inventário";
    } else if (seenHash.has(hash)) {
        category = "C";
        detail = `cópia de ${seenHash.get(hash)}`;
    } else {
        seenHash.set(hash, rel);
        const subject = SUBJECTS[meta.subject];
        const exam = subject
            ? examByKey.get(`${normalize(subject)}|${meta.year}`)
            : null;
        if (exam) {
            category = "D";
            detail = `exame #${exam.id} (${subject} ${meta.year}, ${exam.status})`;
        } else {
            category = "E";
            detail = subject
                ? `sem exame na base: ${subject} ${meta.year}`
                : `disciplina desconhecida: ${meta.subject}`;
        }
    }

    // Para a categoria E, mede o texto extraível (distingue
    // digitalização sem texto de extracção parcial).
    if (category === "E") {
        try {
            const info = await pdfParse(fs.readFileSync(file));
            textChars = String(info.text || "").replace(/\s+/g, " ").trim().length;
            pages = info.numpages ?? null;
        } catch (error) {
            textChars = -1;
            detail += ` | PDF ilegível: ${error.message}`;
        }
    }

    rows.push({ rel, category, detail, textChars, pages, meta });
}

// --- resumo -------------------------------------------

const counts = {};
for (const row of rows) counts[row.category] = (counts[row.category] || 0) + 1;

const labels = {
    A: "resolução/correcção (não é enunciado)",
    B: "inventário",
    C: "cópia exacta de outro PDF",
    D: "enunciado de exame já existente na base",
    E: "enunciado sem exame na base"
};

console.log(`PDFs totais: ${rows.length}`);
for (const key of ["A", "B", "C", "D", "E"]) {
    console.log(`  ${key} ${String(counts[key] || 0).padStart(3)}  ${labels[key]}`);
}

const semTexto = rows.filter((r) => r.category === "E" && r.textChars !== null && r.textChars < 200);
const parcial = rows.filter((r) => r.category === "E" && r.textChars !== null && r.textChars >= 200);
console.log(`\n  E sem texto extraível: ${semTexto.length}`);
console.log(`  E com texto (extracção parcial): ${parcial.length}`);

const byKey = new Map();
for (const row of rows) {
    if (!row.meta || row.meta.kind !== "exam") continue;
    const subject = SUBJECTS[row.meta.subject] || row.meta.subject;
    const key = `${subject} ${row.meta.year}`;
    if (!byKey.has(key)) byKey.set(key, []);
    byKey.get(key).push(row);
}
console.log(`\nExames distintos (disciplina+ano) referidos na pasta: ${byKey.size}`);
console.log(`Na base UP: ${exams.length} exames`);

console.log("\n--- categoria E (sem exame na base) ---");
for (const row of rows.filter((r) => r.category === "E")) {
    console.log(`${row.rel.padEnd(70)} ${String(row.textChars).padStart(7)}  ${row.detail}`);
}

const csv = [
    "ficheiro;categoria;detalhe;caracteres_texto;paginas",
    ...rows.map((r) => [r.rel, r.category, r.detail, r.textChars ?? "", r.pages ?? ""].join(";"))
].join("\n");
fs.writeFileSync(OUT_CSV, csv);
console.log(`\nCSV: ${OUT_CSV}`);

await sequelize.close();
