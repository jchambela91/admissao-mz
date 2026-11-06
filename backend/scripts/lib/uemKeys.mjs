// =====================================================
// LEITURA DAS CORRECÇÕES UEM ("Exames Uploads 30-10-2026")
//
// As correcções vêm em cinco formatos diferentes:
//
//   A) "Questão 12 | Resposta: D"      (História, Geografia)
//   B) "12. Resposta: D"               (Inglês)
//   C) "Questão 12 · …\n Resposta proposta: D*"  (Francês)
//   D) "Questão 12 | D*" + grelha      (Português)
//   E) "Questão 12 …\n Resposta Correcta: Opção D" (Filosofia)
//
// Cada leitura devolve, por número de questão, a letra e
// a marca de ressalva:
//   ""        resposta simples (utilizável)
//   "*"       ressalva
//   "?"       inferência não confirmada
//   "/"       mais de uma alternativa (ex.: A/B)
//   "P"       pendente / sem opção correcta
//   "X"       anulada
// =====================================================

import fs from "fs";
import pdfParse from "pdf-parse/lib/pdf-parse.js";

export const readText = async (file) => {
    const { text, numpages } = await pdfParse(fs.readFileSync(file));
    return {
        text: String(text || "")
            .replace(/\r/g, "\n")
            .replace(/\u00a0/g, " "),
        pages: numpages
    };
};

const markOf = (raw) => {

    const value = String(raw || "").trim().toUpperCase();

    if (!value) return "";

    if (/^[A-E]\/[A-E]$/.test(value)) return "/";
    if (/^SEM\s*OP/.test(value)) return "P";
    if (/^PENDENTE/.test(value)) return "P";
    if (/^ANULADA/.test(value)) return "X";
    if (/^P$/.test(value)) return "P";

    return "";
};

// A) "Questão 12 | Resposta: D" / "Questão 12 · Resposta: D"
const familyA = (text) => {

    const answers = {};

    for (const match of text.matchAll(
        /Quest[ãa]o\s*(\d{1,3})\s*[^\n]{0,60}?Resposta\s*:?\s*([A-E](?:\/[A-E])?|SEM\s*OP[ÇC][ÃA]O|PENDENTE|ANULADA\*?)\s*([?*]?)/gi
    )) {
        const number = Number(match[1]);
        const letters = match[2].toUpperCase();
        const mark = markOf(letters) || (match[3] ? match[3] : "");

        answers[number] = {
            letters: /^[A-E](\/[A-E])?$/.test(letters) ? letters : "",
            mark
        };
    }

    return answers;
};

// B) "12. Resposta: D" (Inglês)
const familyB = (text) => {

    const answers = {};

    for (const match of text.matchAll(
        /(\d{1,3})\s*[.)]?\s*(?:⚠\s*)?Resposta\s*:?\s*([A-E](?:\/[A-E])?)\s*([?*]?)/gi
    )) {
        const number = Number(match[1]);
        if (number > 100) continue;
        answers[number] = {
            letters: match[2].toUpperCase(),
            mark: match[3] || ""
        };
    }

    return answers;
};

// C) "Questão 12 · …\nResposta proposta: D*"
const familyC = (text) => {

    const answers = {};

    const blocks = [...text.matchAll(/Quest[ãa]o\s*(\d{1,3})\s*[·|.:\-–]/g)];

    for (let i = 0; i < blocks.length; i++) {

        const start = blocks[i].index;
        const end = i + 1 < blocks.length ? blocks[i + 1].index : text.length;
        const body = text.slice(start, end);

        const found = body.match(
            /Resposta proposta\s*:?\s*([A-E](?:\s*\/\s*[A-E])?|SEM\s*OP[ÇC][ÃA]O|PENDENTE|ANULADA\*?)\s*([?*]?)/i
        );

        if (!found) continue;

        const letters = found[1].toUpperCase().replace(/\s+/g, "");
        const mark = markOf(letters) || (found[2] ? found[2] : "");

        answers[Number(blocks[i][1])] = {
            letters: /^[A-E](\/[A-E])?$/.test(letters) ? letters : "",
            mark
        };
    }

    return answers;
};

// D) Português: "Questão 01 | D*" (grelha repetida no início do ano)
const familyD = (text) => {

    const answers = {};

    for (const match of text.matchAll(
        /Quest[ãa]o\s*(\d{1,3})\s*\|\s*([A-E](?:\s*\/\s*[A-E])?|PENDENTE|SEM\s*OP[ÇC][ÃA]O|—|-)\s*([?*]?)/gi
    )) {
        const letters = match[2].toUpperCase().replace(/\s+/g, "");
        answers[Number(match[1])] = {
            letters: /^[A-E](\/[A-E])?$/.test(letters) ? letters : "",
            mark: markOf(letters) || (match[3] || "")
        };
    }

    return answers;
};

// E) Filosofia: "Resposta Correcta: Opção B"
const familyE = (text) => {

    const answers = {};

    const blocks = [...text.matchAll(/Quest[ãa]o\s*(\d{1,3})\s*[•·|.:\-–]/g)];

    for (let i = 0; i < blocks.length; i++) {

        const start = blocks[i].index;
        const end = i + 1 < blocks.length ? blocks[i + 1].index : text.length;
        const body = text.slice(start, end);

        const found = body.match(
            /Resposta\s*Correcta\s*:?\s*Op[çc][ãa]o\s*([A-E](?:\s*\/\s*[A-E])?)\s*([?*]?)/i
        );

        if (!found) continue;

        const letters = found[1].toUpperCase().replace(/\s+/g, "");

        answers[Number(blocks[i][1])] = {
            letters,
            mark: found[2] || ""
        };
    }

    return answers;
};

// Tabelas de Filosofia: "1 B 2 A 3 C …" (gabarito compacto)
const familyTable = (text) => {

    const answers = {};

    for (const match of text.matchAll(
        /(?:^|\n)\s*(\d{1,3})\s*[|.\-–:]?\s*([A-E])\b(?=\s|$)/g
    )) {
        const number = Number(match[1]);
        if (number < 1 || number > 100) continue;
        if (!answers[number]) {
            answers[number] = { letters: match[2], mark: "" };
        }
    }

    return answers;
};

export const parseKeys = (text) => {

    const families = [
        { name: "A", read: familyA },
        { name: "B", read: familyB },
        { name: "C", read: familyC },
        { name: "D", read: familyD },
        { name: "E", read: familyE }
    ];

    let best = { name: null, answers: {} };

    for (const family of families) {
        const answers = family.read(text);
        const valid = Object.values(answers).filter((item) => item.letters).length;
        const bestValid = Object.values(best.answers).filter((item) => item.letters).length;
        if (valid > bestValid) best = { name: family.name, answers };
    }

    return best;
};

export const usableAnswers = (answers) => {
    const usable = {};
    for (const [number, item] of Object.entries(answers)) {
        if (!item.letters) continue;
        if (item.mark) continue;            // ressalva, ambígua, pendente, anulada
        if (item.letters.includes("/")) continue;
        usable[Number(number)] = item.letters;
    }
    return usable;
};

export { familyTable };
