// Utilitários de leitura dos cadernos de exame da UP.
// Partilhados por import_up_30_10.mjs e answers_up_30_10.mjs.

import PdfExtractionService from "../../src/services/pdfExtractionService.js";

/**
 * "… enunciado  A) x  B) y  C) z  D) w" numa só linha
 * passa a cinco linhas, para o extractor reconhecer as
 * alternativas. Só actua quando as marcas aparecem por
 * ordem A, B, C, D na mesma linha.
 */
export const normalizeLayout = (text) => text
    .split("\n")
    .map((raw) => {

        const line = raw.replace(/\s+$/g, "");
        if (!line.trim()) return line;

        const marks = [...line.matchAll(/(?:^|[\s;:])([A-Ea-e])[).](?=\s)/g)];
        if (marks.length < 3) return line;

        let cursor = 0;
        for (const mark of marks) {
            if (mark[1].toUpperCase() === ["A", "B", "C", "D"][cursor]) cursor++;
        }
        if (cursor < 4) return line;

        const first = marks.findIndex((mark) => mark[1].toUpperCase() === "A");
        if (first < 0) return line;

        const out = [line.slice(0, marks[first].index).trimEnd()];

        for (let i = first; i < marks.length; i++) {
            const start = marks[i].index + marks[i][0].length;
            const end = i + 1 < marks.length ? marks[i + 1].index : line.length;
            out.push(`${marks[i][1].toUpperCase()}. ${line.slice(start, end).trim()}`);
        }

        return out.filter(Boolean).join("\n");

    })
    .join("\n");

/** Questão aproveitável: sem alternativa vazia, >= 2 alternativas, enunciado com texto. */
export const isUsable = (question) => {

    const options = (question.options || [])
        .filter((option) => String(option.option_text || "").trim() || option.image);

    const hasEmpty = (question.options || []).some(
        (option) => !String(option.option_text || "").trim() && !option.image
    );

    return !hasEmpty
        && options.length >= 2
        && String(question.statement || "").trim().length >= 12;
};

/** Nº de questões declarado no cabeçalho do caderno. */
export const statedCount = (text) => {
    const head = text.slice(0, 2600);
    const match = head.match(/(?:total\s+de\s+)?(\d{1,3})\s*(?:perguntas|quest[õo]es|questions)/i);
    const value = match ? Number(match[1]) : null;
    return value && value >= 10 && value <= 80 ? value : null;
};

/** Questões utilizáveis, ordenadas e com o número do caderno preservado. */
export const readQuestions = async (filePath) => {

    const { text, pages } = await PdfExtractionService.readPdf(filePath);

    const questions = PdfExtractionService
        .extractQuestions(normalizeLayout(text))
        .filter(isUsable)
        .sort((a, b) => a.question_number - b.question_number);

    return { text, pages, questions };
};
