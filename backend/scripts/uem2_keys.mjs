// =====================================================
// LEITURA DAS NOVAS CORRECÇÕES UEM
//
//   1) AdmissaoMZ-Frances-16-Correccoes.zip
//      "Pergunta 12 … Resposta: D." / "Resposta: C - texto"
//
//   2) UEM_2026_AdmissaoMZ_Resolvido.zip
//      "Pergunta 12 … RESPOSTA D: texto"
//
// Produz .scratch/uem2-keys.json com, por chave:
//   subject  nome da disciplina na base
//   year     ano
//   variant  "" | "1" | "2" | "3"   (I, II, III)
//   source   ficheiro
//   answers  { número: {letters, mark} }
//
// Uso: node scripts/uem2_keys.mjs
// =====================================================

import fs from "fs";
import path from "path";
import { readText } from "./lib/uemKeys.mjs";

const FRANCES_DIR = ".scratch/uem2/frances";
const UEM2026_DIR = ".scratch/uem2/uem2026";

// Nome do ficheiro (2026) -> disciplina / variante
const UEM2026 = {
    "Filosofia": ["Filosofia", ""],
    "Fisica": ["Física-I", ""],
    "Frances": ["Francês", ""],
    "Geografia-I": ["Geografia-I", "1"],
    "Geografia-II": ["Geografia-II", "2"],
    "Historia-I": ["História-I", "1"],
    "Historia-II": ["História-II", "2"],
    "Inquerito-Socio-Linguistico": ["Inquérito Sociolinguístico", ""],
    "Matematica-I": ["Matemática-I", "1"],
    "Matematica-II": ["Matemática-II", "2"],
    "Matematica-III": ["Matemática-III", "3"],
    "Musica": ["Prova Escrita de Música", ""],
    "Portugues-I": ["Português-I", "1"],
    "Portugues-II": ["Português-II", "2"],
    "Portugues-III": ["Português-III", "3"],
    "Quimica-II": ["Química-II", "2"],
    "TEATRO": ["Prova Escrita de Teatro", ""]
};

// ---------------------------------------------
// blocos "Pergunta N" -> { número: corpo }
// ---------------------------------------------
const blocks = (text) => {

    const found = [...text.matchAll(/Pergunta\s*(\d{1,3})\b/g)];
    const out = new Map();

    for (let i = 0; i < found.length; i++) {
        const start = found[i].index + found[i][0].length;
        const end = i + 1 < found.length ? found[i + 1].index : text.length;
        const number = Number(found[i][1]);
        const body = text.slice(start, end);
        if (!out.has(number)) out.set(number, body);
    }

    return out;
};

// ---------------------------------------------
// Leitura da linha de resposta
//
// Aceita "Resposta: D.", "RESPOSTA D — …",
// "RESPOSTA: B", "Resposta proposta: C - …".
//
// A resposta é a letra que ABRE a linha. O resto da
// linha é comentário: quando nele se fala de outra
// alternativa ("A e C", "C é a pretendida, mas…")
// a resposta continua a ser a letra inicial, mas o
// item fica com ressalva (para o relatório).
//
// Sem letra inicial ("Anulada", "Nenhuma opção…",
// "Proposta: …") não há resposta a aplicar.
// ---------------------------------------------
const NO_LETTER =
    /^\s*(anulada|sem\s|nenhuma|nenhum|não\s|nao\s|dados\s+insuficientes|item\s|modelo|proposta|exemplo|insuficiente|não\s+confirm)/i;

const readAnswer = (body, pattern) => {

    const found = body.match(pattern);
    if (!found) return { letters: "", mark: "P", note: "sem linha de resposta" };

    const tail = body.slice(found.index + found[0].length)
        .split("\n")[0]
        .replace(/\s+/g, " ")
        .trim();

    if (/^anulada/i.test(tail)) return { letters: "", mark: "X", note: tail.slice(0, 70) };
    if (NO_LETTER.test(tail)) return { letters: "", mark: "P", note: tail.slice(0, 70) };

    const lead = tail.match(/^([A-E])(?![A-Za-zÀ-ÿ])/);
    if (!lead) return { letters: "", mark: "P", note: tail.slice(0, 70) };

    const rest = tail.slice(1);

    // Outra alternativa citada no comentário da resposta
    const others = [...rest.matchAll(/(?:^|[\s;,(])([A-E])(?![A-Za-zÀ-ÿ])/g)]
        .map((match) => match[1])
        .filter((letter) => letter !== lead[1]);

    const caveat =
        /\bmas\b|\bno\s+caso\b|\bapenas\b|\btambém\b|\btambem\b|\bequivalent|\berro\b|\bresalva|\baproxim|\bescolar\b|\bpretendid|\binten[çc]/i
            .test(rest);

    const flags = [];
    if (others.length) flags.push(`cita ${[...new Set(others)].join(",")}`);
    if (caveat) flags.push("ressalva");

    return {
        letters: lead[1],
        mark: "",
        note: flags.length ? `${flags.join("; ")} — ${tail.slice(0, 70)}` : "",
        flagged: flags.length > 0
    };
};

// ---------------------------------------------
// FRANCÊS: "Resposta: D." / "Resposta: C - texto"
// ---------------------------------------------
const readFrances = (text) => {

    const answers = {};

    for (const [number, body] of blocks(text)) {
        answers[number] = readAnswer(
            body,
            /Resposta\s*(?:proposta\s*)?\s*:\s*/i
        );
    }

    return answers;
};

// ---------------------------------------------
// UEM 2026: "RESPOSTA D: texto" / "RESPOSTA D — texto"
// ---------------------------------------------
const read2026 = (text) => {

    const answers = {};

    for (const [number, body] of blocks(text)) {
        answers[number] = readAnswer(body, /RESPOSTA\b\s*[:\-–—]?\s*/);
    }

    return answers;
};

// ---------------------------------------------
// resumo de uma chave
// ---------------------------------------------
const summarise = (file, answers) => {

    const numbers = Object.keys(answers).map(Number).sort((a, b) => a - b);
    const withLetter = numbers.filter(
        (n) => answers[n].letters && !answers[n].mark
    );
    const flagged = withLetter.filter((n) => answers[n].flagged);
    const withoutLetter = numbers.filter(
        (n) => !answers[n].letters || answers[n].mark
    );

    const contiguous =
        numbers.length > 0 &&
        numbers.every((value, index) => value === numbers[0] + index);

    return {
        file: path.basename(file),
        count: numbers.length,
        letters: withLetter.length,
        from: numbers[0] ?? null,
        to: numbers[numbers.length - 1] ?? null,
        contiguous,
        flagged: flagged.length,
        missing: withoutLetter.map((n) => `${n}${answers[n].mark || ""}`)
    };
};

const keys = [];
const report = { frances: [], uem2026: [] };

// --- Francês ---------------------------------
for (const file of fs.readdirSync(FRANCES_DIR).filter((name) => name.endsWith(".pdf")).sort()) {

    const { text } = await readText(path.join(FRANCES_DIR, file));

    // O ficheiro da 12.ª classe (2011-II) não é UEM
    const yearMatch = file.match(/UEM-(\d{4})/i);
    if (!yearMatch) {
        report.frances.push({ file, skipped: "não é UEM" });
        continue;
    }

    const year = Number(yearMatch[1]);
    const answers = readFrances(text);

    report.frances.push({ year, ...summarise(file, answers) });
    keys.push({ subject: "Francês", year, variant: "", source: file, answers });
}

// --- UEM 2026 --------------------------------
for (const file of fs.readdirSync(UEM2026_DIR).filter((name) => name.endsWith(".pdf")).sort()) {

    const token = file
        .replace(/^AdmissaoMZ_UEM_2026_/, "")
        .replace(/\.pdf$/i, "");

    const target = UEM2026[token];

    if (!target) {
        report.uem2026.push({ file, skipped: "sem correspondência" });
        continue;
    }

    const { text } = await readText(path.join(UEM2026_DIR, file));
    const answers = read2026(text);

    report.uem2026.push({
        file,
        subject: target[0],
        variant: target[1],
        ...summarise(file, answers)
    });

    keys.push({
        subject: target[0],
        year: 2026,
        variant: target[1],
        source: file,
        answers
    });
}

fs.mkdirSync(".scratch", { recursive: true });
fs.writeFileSync(
    ".scratch/uem2-keys.json",
    JSON.stringify({ keys, report }, null, 1)
);

console.log("--- FRANCÊS ---");
for (const item of report.frances) {
    if (item.skipped) {
        console.log(`${item.file.padEnd(46)} ${item.skipped}`);
        continue;
    }
    console.log(
        `${item.file.padEnd(46)} ${String(item.year)} ` +
        `${String(item.count).padStart(3)} respostas ` +
        `(${item.from}..${item.to}${item.contiguous ? "" : ", com falhas"}) ` +
        `sem resposta=${item.missing.length} ressalvas=${item.flagged}`
    );
}

console.log("\n--- UEM 2026 ---");
for (const item of report.uem2026) {
    if (item.skipped) {
        console.log(`${item.file.padEnd(46)} ${item.skipped}`);
        continue;
    }
    console.log(
        `${item.file.padEnd(46)} ${item.subject.padEnd(26)} v${item.variant || "-"} ` +
        `${String(item.count).padStart(3)} respostas ` +
        `(${item.from}..${item.to}${item.contiguous ? "" : ", com falhas"}) ` +
        `sem resposta=${item.missing.length} ressalvas=${item.flagged}`
    );
}
