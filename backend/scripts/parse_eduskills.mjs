import "dotenv/config";
import PdfExtractionService from "../src/services/pdfExtractionService.js";

const file = process.argv[2];
const { text } = await PdfExtractionService.readPdf(file);

const clean = text.split("\n").filter((line) => {
    const t = line.trim();
    if (!t) return false;
    if (/^Correcção do Exame de Admissão/i.test(t)) return false;
    if (/^\d+ de \d+\d{2}\/\d{2}\/\d{4}/.test(t)) return false;
    if (/^Exames – ISPG|^Exame de Admissão\s*$/i.test(t)) return false;
    if (/Biblioteca Digital EduSkills|eduskills\.co\.mz/i.test(t)) return false;
    if (/^(Exames|Livros|Simuladores|Editais|Bolsas de Estudo|Jurídico|Termos de Uso|Politicas de|Política de|Direitos Autorais|Sobre|Contacto|Suporte|©)/i.test(t)) return false;
    return true;
});

const blocks = new Map();
let current = null;
let buf = [];

const flush = () => {
    if (current) blocks.set(current, ((blocks.get(current) || "") + "\n" + buf.join("\n")).trim());
    buf = [];
};

for (const line of clean) {
    const t = line.trim();
    const m = t.match(/^(\d{1,3})\.\s+/);
    if (m && Number(m[1]) >= 1 && Number(m[1]) <= 120) {
        flush();
        current = Number(m[1]);
        buf.push(t.replace(/^(\d{1,3})\.\s+/, ""));
        continue;
    }
    if (current) buf.push(t);
}
flush();

const normalize = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const tokens = (s) => new Set(normalize(s).split(" ").filter((w) => w.length > 3));

const parse = (block) => {
    const options = {};
    let explanation = "";
    const lines = block.split("\n");
    let mode = "statement";
    let last = null;

    for (const line of lines) {
        const t = line.trim();
        if (/^Explica[çc][ãa]o/i.test(t)) {
            mode = "explanation";
            explanation += " " + t.replace(/^Explica[çc][ãa]o\s*:\s*/i, "");
            continue;
        }
        if (mode === "statement" || (mode === "option" && !/^[A-E]\.\s/.test(t))) {
            const opt = t.match(/^([A-E])\.\s*(.*)$/);
            if (opt) {
                options[opt[1]] = opt[2];
                last = opt[1];
                mode = "option";
                continue;
            }
            if (mode === "option" && last && t.length > 0) {
                options[last] += " " + t;
                continue;
            }
        }
        if (mode === "explanation") explanation += " " + t;
    }

    const explanationTokens = tokens(explanation);
    const scored = Object.entries(options).map(([letter, text]) => {
        const optionTokens = tokens(text);
        let overlap = 0;
        for (const w of optionTokens) if (explanationTokens.has(w)) overlap++;
        const score = optionTokens.size ? overlap / optionTokens.size : 0;
        const exact = normalize(explanation).includes(normalize(text)) && normalize(text).length > 12;
        return { letter, text, score: Number(score.toFixed(2)), exact };
    });

    const best = scored.slice().sort((a, b) => b.score - a.score);
    return { options, explanation, scored: best };
};

for (const [n, block] of blocks) {
    const { options, explanation, scored } = parse(block);
    const chosen = scored[0];
    console.log(`\nQ${n} -> ${chosen?.letter} (${chosen?.score}${chosen?.exact ? " exact" : ""})`);
    for (const o of scored) console.log(`   ${o.letter}) ${o.text.slice(0, 110)}${o.exact ? " *" : ""}`);
    console.log(`   EXP: ${explanation.replace(/\s+/g, " ").slice(0, 220)}`);
}
