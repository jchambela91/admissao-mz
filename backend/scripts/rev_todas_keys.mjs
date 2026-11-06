// =====================================================
// GABARITOS — "EXAMES TODAS RESPOSTAS - UEM E UP"
//
// Lê todos os cadernos das duas subpastas, extrai a
// resposta de cada pergunta e grava um índice por
// instituição + disciplina + ano + variante.
//
// Só entram letras únicas e explícitas. Respostas
// ambíguas (A/B), pendentes, anuladas ou descritivas
// ficam de fora — nunca são inventadas.
//
// Uso:
//   node scripts/rev_todas_keys.mjs
// =====================================================

import fs from "fs";
import path from "path";

import { readText, parseKeys } from "./lib/uemKeys.mjs";

const ROOT = String.raw`D:\Admissao MZ\Exames\EXAMES TODAS RESPOSTAS - UEM E UP`;
const UEM_DIR = path.join(ROOT, "UEM TODAS RESPOSTAS");
const UP_DIR = path.join(ROOT, "UP TODAS RESPOSTAS");
const SAIDA = path.resolve(".scratch/rev-todas-keys.json");

// -----------------------------------------------------
// TEXTO
// -----------------------------------------------------

const cacheDir = path.resolve(".scratch/rev-todas-txt");
fs.mkdirSync(cacheDir, { recursive: true });

const getText = async (file) => {
    const cache = path.join(cacheDir, path.basename(file).replace(/[^\w.-]+/g, "_") + ".txt");
    if (fs.existsSync(cache)) return fs.readFileSync(cache, "utf8");
    const { text } = await readText(file);
    fs.writeFileSync(cache, text, "utf8");
    return text;
};

const norm = (value) => String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

// -----------------------------------------------------
// METADADOS DO FICHEIRO
// -----------------------------------------------------

const SUBJECTS = [
    ["matematica", "Matemática"],
    ["maematica", "Matemática"],
    ["fisica", "Física"],
    ["quimica", "Química"],
    ["biologia", "Biologia"],
    ["portugues", "Português"],
    ["geografia", "Geografia"],
    ["historia", "História"],
    ["filosofia", "Filosofia"],
    ["frances", "Francês"],
    ["ingles", "Inglês"],
    ["desenho", "Desenho"],
    ["anestesia", "Anestesia"]
];

const subjectOf = (name) => {
    const value = norm(name);
    const found = SUBJECTS.find(([key]) => value.includes(key));
    return found ? found[1] : null;
};

const ROMAN = /^(I|II|III|IV)$/;

const metaFromName = (file, institution) => {
    const base = path.basename(file, ".pdf");
    const subject = subjectOf(base);
    const years = [...base.matchAll(/(?<!\d)(20\d{2})(?!\d)/g)].map((m) => Number(m[1]));
    const year = years.length === 1 ? years[0] : null;

    let variant = "";
    const roman = base.match(/_(I|II|III|IV)(?:_|$)/);
    if (roman) variant = roman[1];

    return { file, institution, subject, year, variant, base, multiYear: years.length > 1 };
};

// -----------------------------------------------------
// LEITORES
// -----------------------------------------------------

/**
 * Junta respostas que têm a mesma chave (ano|variante).
 */
const add = (store, year, variant, number, letter) => {
    if (!year || !letter) return;
    if (!/^[A-E]$/.test(letter)) return;
    const n = Number(number);
    if (!Number.isInteger(n) || n < 1 || n > 120) return;

    const key = `${year}|${variant || ""}`;
    const bucket = store[key] || (store[key] = {});
    if (!bucket[n]) bucket[n] = letter;
};

/**
 * Correcções UEM com marcadores tipográficos:
 *   "Questão 12 | Resposta: D"
 *   "12. Resposta: D"
 *   "Questão 12 · ... Resposta proposta: D"
 *   "Questão 12 | D"
 *   "Questão 12 ... Resposta Correcta: Opção D"
 * Para ficheiros de um só ano usamos o parseKeys já
 * existente; para compilações lemos por evento.
 */
const usableMark = (mark) => !mark || mark === "*";

const parseSingle = (text, year, variant) => {
    const store = {};
    const best = parseKeys(text);
    for (const [number, item] of Object.entries(best.answers)) {
        if (!item.letters) continue;
        if (!usableMark(item.mark)) continue;   // "?", "/", "P", "X"
        if (String(item.letters).includes("/")) continue;
        add(store, year, variant, number, String(item.letters).trim().toUpperCase());
    }
    return store;
};

/**
 * Compilações (Português, Filosofia): avança no texto e
 * associa cada resposta ao último cabeçalho de ano.
 */
const parseCollection = (text, headings, questionPattern) => {
    const store = {};
    const events = [];

    for (const heading of headings) {
        for (const match of text.matchAll(heading.re)) {
            const info = heading.read(match);
            if (info?.year) {
                events.push({ index: match.index, type: "year", ...info });
            }
        }
    }

    for (const match of text.matchAll(questionPattern)) {
        events.push({ index: match.index, type: "question", number: Number(match[1]) });
    }

    events.sort((a, b) => a.index - b.index);

    let current = null;

    for (let i = 0; i < events.length; i++) {
        const event = events[i];

        if (event.type === "year") {
            current = { year: event.year, variant: event.variant || "" };
            continue;
        }

        if (!current) continue;

        // Bloco da pergunta até ao próximo cabeçalho ou
        // pergunta. O parseKeys valida letra única, ressalva
        // e ambiguidade.
        let end = text.length;
        for (let j = i + 1; j < events.length; j++) {
            end = events[j].index;
            break;
        }

        const block = text.slice(event.index, end);
        const best = parseKeys(block);

        for (const [number, item] of Object.entries(best.answers)) {
            if (!item.letters) continue;
            if (!usableMark(item.mark)) continue;
            if (String(item.letters).includes("/")) continue;
            add(store, current.year, current.variant, event.number, String(item.letters).trim().toUpperCase());
        }
    }

    return store;
};

/**
 * Brochuras Física/Matemática/Química/Biologia:
 * o número da pergunta está na linha "1." e a resposta
 * vem marcada como "Resposta: A" / "Resposta: “A”".
 */
// As brochuras vêm sem espaços em muitos pontos
// ("Aresp ostacertaéD."). Procuramos os marcadores
// numa cópia comprimida e devolvemos a posição original.
const compressWithMap = (text) => {
    let compressed = "";
    const map = [];
    for (let i = 0; i < text.length; i++) {
        if (/\s/.test(text[i])) continue;
        compressed += text[i].toLowerCase();
        map.push(i);
    }
    return { compressed, map };
};

const BROCHURE_ANSWER_PATTERNS = [
    /sol(?:ução)?\.?:?\[?([a-e])\]?/g,
    /respostacorrecta(?:e|é)?([a-e])/g,
    /respostacerta(?:e|é)?([a-e])/g,
    /alternativacorrecta(?:e|é)?([a-e])/g,
    /resposta:?[“"]?([a-e])/g
];

const parseBrochure = (text, headingPatterns) => {
    const store = {};
    const events = [];

    for (const heading of headingPatterns) {
        for (const match of text.matchAll(heading.re)) {
            const info = heading.read(match);
            if (info?.year) {
                events.push({ index: match.index, type: "year", ...info });
            }
        }
    }

    for (const match of text.matchAll(/(?:^|\n)\s*(\d{1,3})\s*\.(?=\s*[A-Za-zÀ-ÿ(“"])/g)) {
        events.push({ index: match.index, type: "question", number: Number(match[1]) });
    }

    const { compressed, map } = compressWithMap(text);

    for (const pattern of BROCHURE_ANSWER_PATTERNS) {
        for (const match of compressed.matchAll(pattern)) {
            events.push({
                index: map[match.index],
                type: "answer",
                letter: match[1].toUpperCase(),
                raw: match[0]
            });
        }
    }

    events.sort((a, b) => a.index - b.index);

    let current = null;
    let question = null;
    let answered = false;

    for (const event of events) {
        if (event.type === "year") {
            current = { year: event.year, variant: event.variant || "" };
            question = null;
            answered = false;
            continue;
        }
        if (event.type === "question") {
            if (question === null) {
                question = event.number;
                answered = false;
            } else if (event.number === question + 1) {
                question = event.number;
                answered = false;
            }
            // Números de passos da resolução (1., 2., ...)
            // não fazem avançar a pergunta.
            continue;
        }
        if (!current || question === null || answered) continue;

        add(store, current.year, current.variant, question, event.letter);
        answered = true;
    }

    return store;
};

/**
 * Cadernos UP: "Pergunta 12" + "RESPOSTA C — ...".
 * Respostas com duas letras (C/D) ou sem letra não são
 * usadas.
 */
const parseUp = (text, year, variant) => {
    const store = {};
    const events = [];

    for (const match of text.matchAll(/Pergunta\s+(\d{1,3})\b/g)) {
        events.push({ index: match.index, type: "question", number: Number(match[1]) });
    }

    for (const match of text.matchAll(/^RESPOSTA\s*([A-E])?\s*(.*)$/gm)) {
        events.push({
            index: match.index,
            type: "answer",
            letter: match[1] || "",
            raw: match[0]
        });
    }

    events.sort((a, b) => a.index - b.index);

    let question = null;

    for (const event of events) {
        if (event.type === "question") {
            question = event.number;
            continue;
        }
        if (!question) continue;
        if (!event.letter) {
            question = null;      // descritiva não serve
            continue;
        }
        // "RESPOSTA C, D e E são falsas..." -> ambígua
        if (/^\s*(?:[A-E]\s*[,/e]\s*[A-E]|[A-E]\s+e\s+[A-E])/i.test(event.raw.slice(8))) {
            question = null;
            continue;
        }
        add(store, year, variant, question, event.letter);
        question = null;
    }

    return store;
};

// -----------------------------------------------------
// REGRAS POR FICHEIRO
// -----------------------------------------------------

const PT_HEADINGS = [{
    re: /(?:^|\n)\s*(?:Exame\s+de\s+)?Portugu[êe]s\s*(I{1,4}|IV)?\s*[·—–-]\s*(20\d{2})\b/g,
    read: (m) => ({ year: Number(m[2]), variant: m[1] || "" })
}];

const PT_ANSWERS = [
    /Quest[ãa]o\s*(\d{1,3})\s*\|\s*([A-E])(?:\s*[/e]\s*[A-E])?\s*([?*]?)/gi,
    /Quest[ãa]o\s*(\d{1,3})[^\n]{0,80}?Resposta\s*:?\s*([A-E])(?:\s*[/e]\s*[A-E])?\s*([?*]?)/gi
];

const FILO_HEADINGS = [{
    re: /UEM\s*[•·]\s*Exame de Admiss[ãa]o de Filosofia\s*\((\d{4})\)/g,
    read: (m) => ({ year: Number(m[1]), variant: "" })
}];

const FILO_ANSWERS = [
    /Quest[ãa]o\s*(\d{1,3})[^\n]{0,120}?Resposta\s*Correcta\s*:?\s*Op[çc][ãa]o\s*([A-E])(?:\s*[/e]\s*[A-E])?\s*([?*]?)/gi,
    /Quest[ãa]o\s*(\d{1,3})\s*[•·|.:\-–][\s\S]{0,900}?Resposta\s*Correcta\s*:?\s*Op[çc][ãa]o\s*([A-E])(?:\s*[/e]\s*[A-E])?\s*([?*]?)/gi
];

const BROCHURE_RULES = [
    {
        files: ["BROCHURA-FISICA-RESOLUCAO-2.pdf"],
        match: /BROCHURA-FISICA/i,
        subject: "Física",
        headings: [{
            re: /Resolu[çc][ãa]o\s*do\s*Exame\s*de\s*Admiss[ãa]o\s*(?:de\s*F[íi]sica\s*)?(?:de\s*)?(20\d{2})(?:\s*[-–]\s*(I{1,4}))?/g,
            read: (m) => ({ year: Number(m[1]), variant: (m[2] || "").replace(/\s+/g, "") })
        }]
    },
    {
        files: ["MAematica-brochura_exames_2013_2025-4-1-1.pdf"],
        match: /MAematica|Matem[aá]tica/i,
        subject: "Matemática",
        headings: [{
            re: /Exame\s*(?:de\s*)?Matem[áa]tica\s*(I(?:\s*I){0,3})?\s*de\s*(20\d{2})\s*([AB])?/gi,
            read: (m) => ({
                year: Number(m[2]),
                variant: (m[1] || "").replace(/\s+/g, "") || (m[3] ? m[3].toUpperCase() : "")
            })
        }]
    },
    {
        files: ["Brochura_QUIMICA_2025.pdf"],
        match: /QUIMICA/i,
        subject: "Química",
        headings: [{
            re: /Exame\s*de\s*Quimica\s*(I{1,2})?\s*[-–]\s*(20\d{2})/gi,
            read: (m) => ({ year: Number(m[2]), variant: m[1] || "" })
        }]
    },
    {
        files: ["Brochura-de-exames-resolvidos_UEM_Biologia_2013-2025.pdf"],
        match: /Biologia/i,
        subject: "Biologia",
        headings: [{
            re: /Resolu[çc][ãa]o\s*de\s*[“"]?Exerc[íi]cios\s*Adaptados[”"]?\s*do\s*Exame\s*de\s*Admiss[ãa]o\s*de\s*Biologia\s*(20\d{2})(?:\s*[-–]\s*(I{1,4}))?/gi,
            read: (m) => ({ year: Number(m[1]), variant: m[2] || "" })
        }]
    }
];

// -----------------------------------------------------
// EXECUÇÃO
// -----------------------------------------------------

const files = [
    ...fs.readdirSync(UEM_DIR).filter((f) => /\.pdf$/i.test(f)).map((f) => path.join(UEM_DIR, f)),
    ...fs.readdirSync(UP_DIR).filter((f) => /\.pdf$/i.test(f)).map((f) => path.join(UP_DIR, f))
];

const saida = [];

for (const file of files) {
    const inUp = file.startsWith(UP_DIR);
    const meta = metaFromName(file, inUp ? "UP" : "UEM");
    if (!meta.subject) {
        console.log(`-- sem disciplina: ${path.basename(file)}`);
        continue;
    }

    const name = path.basename(file);
    const brochure = BROCHURE_RULES.find((rule) => rule.files.includes(name));
    const collection = /UEM_Portugues|Filosofia/i.test(name);

    if (!brochure && !collection && meta.multiYear) {
        console.log(`-- vários anos (ignorado): ${name}`);
        continue;
    }
    if (!brochure && !collection && !meta.year) {
        console.log(`-- sem ano: ${name}`);
        continue;
    }

    const text = await getText(file);
    let keys = {};

    if (brochure) {
        keys = parseBrochure(text, brochure.headings);
    } else if (meta.institution === "UP") {
        if (/UEM_Ingles/i.test(name)) {
            keys = parseSingle(text, meta.year, "");
        } else {
            keys = parseUp(text, meta.year, meta.variant);
        }
    } else if (/UEM_Portugues/i.test(name)) {
        keys = parseCollection(text, PT_HEADINGS, /Quest[ãa]o\s*(\d{1,3})\b/g);
    } else if (/Filosofia/i.test(name)) {
        keys = parseCollection(text, FILO_HEADINGS, /Quest[ãa]o\s*(\d{1,3})\b/g);
    } else {
        keys = parseSingle(text, meta.year, meta.variant);
    }

    for (const [key, answers] of Object.entries(keys)) {
        const [year, variant] = key.split("|");
        if (!Object.keys(answers).length) continue;
        saida.push({
            file: path.basename(file),
            folder: meta.institution,
            subject: brochure?.subject || meta.subject,
            year: Number(year),
            variant,
            answers
        });
    }
}

fs.writeFileSync(SAIDA, JSON.stringify(saida, null, 1), "utf8");

console.log(`\nficheiros lidos: ${files.length}`);
console.log(`índices com respostas: ${saida.length}`);
for (const item of saida.sort((a, b) =>
    a.folder.localeCompare(b.folder) ||
    a.subject.localeCompare(b.subject) ||
    a.year - b.year ||
    a.variant.localeCompare(b.variant)
)) {
    console.log(`${item.folder} | ${item.subject} ${item.year}${item.variant ? "-" + item.variant : ""} | ${Object.keys(item.answers).length} respostas | ${item.file}`);
}
console.log("\ngravado:", SAIDA);
