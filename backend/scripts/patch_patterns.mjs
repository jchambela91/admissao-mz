// Patch pontual: substitui o bloco RESPONSE_PATTERNS
// inteiro por uma versão que aceita colchetes em volta
// da letra (a brochura de Física escreve "Sol.:[D]").
// Idempotente.
import fs from "fs";

const P = new URL("./apply_brochure_answers.mjs", import.meta.url);
let src = fs.readFileSync(P, "utf8");

const BLOCK = [
    "const RESPONSE_PATTERNS = [",
    "    // Colchetes/parêntesis opcionais em volta da",
    "    // letra: a brochura de Física escreve",
    "    // \"Sol.:[D]\" e \"Resposta:“B”\".",
    "    /resposta\\s*:\\s*[\"“”]?\\s*[\\[(]?\\s*([A-E])\\b/i,",
    "    /resposta\\s+([A-E])\\b/i,                  // Resposta C",
    "    /^sol\\.?\\s*:\\s*\\[?\\s*([A-E])\\b/i,         // Sol.:C",
    "    // \"Sol.:B\" na Física pode aparecer colado ao",
    "    // fim de uma linha de conta (\"=3KJ Sol.:B\")",
    "    // ou com colchetes (\";Sol.:[D]\"), por isso",
    "    // sem âncora e com \"[\" opcional:",
    "    /[^a-z]sol\\.?\\s*:\\s*\\[?\\s*([A-E])\\b/i,     // ...Sol.:[C]",
    "    /res\\s*p?\\s*ost\\s*a\\s*certa\\s*[ée]\\s*([A-E])/i, // resposta certa é E",
    "    /alternativa\\s*correcta\\s*[ée]\\s*([A-E])/i   // alternativa correcta é B",
    "];"
].join("\n");

const re = /const RESPONSE_PATTERNS = \[[\s\S]*?\];/;

if (!re.test(src)) {
    console.log("BLOCO NAO ENCONTRADO");
    process.exit(1);
}

src = src.replace(re, BLOCK);
fs.writeFileSync(P, src);
console.log("bloco RESPONSE_PATTERNS substituido");
