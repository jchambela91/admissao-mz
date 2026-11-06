// =====================================================
// CHAVES DAS CORRECÇÕES UEM — "Exames Uploads 30-10-2026"
//
// Lê todas as correcções (incluindo as que vêm dentro
// dos dois ZIP: Geografia e Inglês), separa as
// compilações por ano (Português e Filosofia) e compara
// com os exames UEM que estão em revisão na base:
//
//   - quantas respostas a correcção tem
//   - quantas são utilizáveis (letra única, sem
//     ressalva / ambígua / pendente / anulada)
//   - se a numeração começa em 1 ou em 41
//
// Só imprime; não escreve na base.
//
// Uso: node scripts/uem_keys_30_10.mjs [--json]
// =====================================================

import fs from "fs";
import path from "path";

import { sequelize, Exam, Subject } from "../src/models/index.js";
import { readText, parseKeys, usableAnswers } from "./lib/uemKeys.mjs";

const ROOT = String.raw`D:\Admissao MZ\Exames Uploads 30-10-2026`;
const WRITE_JSON = process.argv.includes("--json");

const SUBJECT_ALIASES = {
    "historia": "História",
    "geografia": "Geografia",
    "ingles": "Inglês",
    "frances": "Francês",
    "filosofia": "Filosofia",
    "portugues": "Português"
};

const normalize = (value) => String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

// -----------------------------------------------------
// Quando um PDF junta vários anos, corta por secção
// -----------------------------------------------------

const splitSections = (text, pattern) => {

    const marks = [];

    for (const match of text.matchAll(pattern)) {
        marks.push({ index: match.index, key: match[0], year: Number(match.groups?.year ?? match[2]) });
    }

    const unique = [];

    for (const mark of marks) {
        if (unique.some((item) => item.year === mark.year && item.index === mark.index)) continue;
        if (unique.some((item) => item.year === mark.year)) continue;
        unique.push(mark);
    }

    const sections = [];

    for (let i = 0; i < unique.length; i++) {
        const start = unique[i].index;
        const end = i + 1 < unique.length ? unique[i + 1].index : text.length;
        sections.push({
            year: unique[i].year,
            label: unique[i].key,
            text: text.slice(start, end)
        });
    }

    return sections;
};

// -----------------------------------------------------
// Ficheiros -> chaves por (disciplina, ano, variante)
// -----------------------------------------------------

const keys = new Map();
const sources = [];

const addKey = (subject, year, variant, answers, source) => {

    const key = `${subject}|${year}|${variant || ""}`;
    const usable = usableAnswers(answers);
    const numbers = Object.keys(answers).map(Number);

    const entry = {
        key,
        subject,
        year,
        variant: variant || "",
        source,
        answers,
        usable,
        total: numbers.length,
        usableCount: Object.keys(usable).length,
        first: numbers.length ? Math.min(...numbers) : null,
        last: numbers.length ? Math.max(...numbers) : null
    };

    const previous = keys.get(key);

    if (!previous || entry.usableCount > previous.usableCount) {
        keys.set(key, entry);
    }

    sources.push(entry);
};

// ficheiros individuais

const singleFiles = [];

const collect = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) { collect(full); continue; }
        if (!/\.pdf$/i.test(entry.name)) continue;
        if (/-1\.pdf$/i.test(entry.name)) continue;
        if (/Simulado/i.test(entry.name)) continue;
        singleFiles.push(full);
    }
};

collect(ROOT);

for (const file of singleFiles.sort()) {

    const rel = path.relative(ROOT, file).split(path.sep).join("/");
    const name = path.basename(file);

    if (/Filosofia_2011-2026/i.test(name)) {

        const { text } = await readText(file);
        const sections = splitSections(
            text,
            /Exame de Admiss[ãa]o de Filosofia \((?<year>20\d{2})\)/g
        );

        for (const section of sections) {
            const { answers } = parseKeys(section.text);
            if (Object.keys(answers).length) {
                addKey("Filosofia", section.year, "", answers, `${rel}#${section.year}`);
            }
        }

        continue;
    }

    if (/UEM_Portugues/i.test(name)) {

        const { text } = await readText(file);
        const sections = splitSections(
            text,
            /Portugu[êe]s\s*(I{1,3}V?|IV)?\s*[·\-–]\s*(?<year>20\d{2})/g
        );

        for (const section of sections) {
            const variant = (section.label.match(/Portugu[êe]s\s*(I{1,3}V?|IV)?/i)?.[1] || "")
                .toUpperCase();
            const { answers } = parseKeys(section.text);
            if (Object.keys(answers).length) {
                addKey("Português", section.year, variant === "IV" ? "4" : variant, answers, `${rel}#${section.year}`);
            }
        }

        continue;
    }

    const match = name.match(/^(?:AdmissaoMZ_|UEM_)?(.+?)_UEM_?(?:12Classe_)?(\d{4})(?:_(I{1,3}V?|IV))?/i)
        || name.match(/^(?:AdmissaoMZ_|UEM_)?(.+?)_UEM_(\d{4})/i);

    const subjectRaw = normalize(
        name.replace(/^.*?UEM_?/i, "")
            .replace(/(?:AdmissaoMZ_|UEM_)?\w*_?(?:12Classe_)?\d{4}.*$/i, "")
    );

    const yearMatch = name.match(/(20\d{2}|19\d{2})/);
    const variantMatch = name.match(/_(I{1,3}V?|IV)\b/);

    let subject = null;

    for (const [alias, label] of Object.entries(SUBJECT_ALIASES)) {
        if (normalize(name).includes(alias)) { subject = label; break; }
    }

    if (!subject || !yearMatch) {
        sources.push({ file: rel, skipped: "não reconhecido" });
        continue;
    }

    const { text } = await readText(file);
    const { name: family, answers } = parseKeys(text);

    addKey(
        subject,
        Number(yearMatch[1]),
        (variantMatch?.[1] || "").toUpperCase().replace("IV", "4"),
        answers,
        rel
    );

    console.log(
        `${rel.padEnd(72)} fam=${family || "-"} ` +
        `respostas=${String(Object.keys(answers).length).padStart(3)}`
    );
}

// -----------------------------------------------------
// Comparação com os exames em revisão
// -----------------------------------------------------

const subjects = await Subject.findAll({ raw: true });
const byId = new Map(subjects.map((subject) => [Number(subject.id), subject]));

const exams = await Exam.findAll({
    where: { university_id: 1, status: "review" },
    raw: true,
    order: [["subject_id", "ASC"], ["year", "ASC"]]
});

const romanVariant = (name) => {

    const match = String(name || "").match(/[- ](IV|I{1,3})$/);
    if (!match) return "";

    return match[1] === "IV" ? "4" : match[1];
};

console.log("\n--- exames em revisão com correcção ---");

const rows = [];

for (const exam of exams) {

    const subject = byId.get(Number(exam.subject_id));
    if (!subject) continue;

    const baseName = subject.name.replace(/[- ](IV|I{1,3})$/, "");
    const variant = romanVariant(subject.name);
    const year = Number(exam.year);

    const candidate =
        keys.get(`${baseName}|${year}|${variant}`) ||
        keys.get(`${baseName}|${year}|`) ||
        keys.get(`${subject.name}|${year}|${variant}`);

    if (!candidate) continue;

    const row = {
        exam_id: exam.id,
        subject: subject.name,
        year,
        questions: exam.total_questions,
        keyFile: candidate.source,
        keyTotal: candidate.total,
        keyUsable: candidate.usableCount,
        keyRange: `${candidate.first}..${candidate.last}`
    };

    rows.push(row);

    const fits = Number(exam.total_questions) === candidate.total;
    const allUsable = candidate.usableCount === candidate.total;

    console.log(
        `${String(exam.id).padStart(4)} ${subject.name.padEnd(12)} ${year} ` +
        `exame=${String(exam.total_questions).padStart(2)}q ` +
        `correcção=${String(candidate.total).padStart(2)} (${candidate.keyRange}) ` +
        `usáveis=${String(candidate.usableCount).padStart(2)} ` +
        `${fits ? "CONTAGEM-OK" : "contagem≠"} ${allUsable ? "" : "com-ressalvas"}`
    );
}

if (WRITE_JSON) {
    fs.writeFileSync(
        ".scratch/uem-keys.json",
        JSON.stringify(
            {
                keys: [...keys.values()].map((item) => ({
                    key: item.key,
                    source: item.source,
                    total: item.total,
                    usable: item.usableCount,
                    first: item.first,
                    last: item.last,
                    answers: item.answers,
                    usableAnswers: item.usable
                })),
                rows
            },
            null,
            1
        )
    );
    console.log("\nJSON escrito em .scratch/uem-keys.json");
}

await sequelize.close();
