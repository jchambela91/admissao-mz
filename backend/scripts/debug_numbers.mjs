// Depuração da numeração de questões na extração:
// mostra, linha a linha, por que é que cada candidato
// a "início de questão" foi aceite ou rejeitado
// (espelha a lógica de extractQuestions).
//
// Uso: node scripts/debug_numbers.mjs <caminho.pdf>
import "dotenv/config";
import path from "path";
import { default as Pdf }
    from "../src/services/pdfExtractionService.js";

const file = process.argv[2];

const questionPunct =
    /^(\d{1,3})\s*[.)\-–:]\s*(\S.*)$/;
const questionPlain =
    /^(\d{1,3})\s+(\S.*)$/;

const instructionLine =
    /^(?:Preencha|Na FOLHA|A maquina de leitura|A máquina de leitura|PASSE PARA|INSTRUÇ|INSTRU C|Leia o texto|Indique a alternativa|Disciplina:|Duração:|Duraqio|Questões:|por quest)/i;

const bareAnswer = /^[('“]?[A-E][)'”]?$/i;
const pageFooter = /\bP[áa]gina\s*\d+\s*de\s*\d+\b/i;

const { text } = await Pdf.readPdf(path.resolve(file));
const lines = text.split("\n");

let lastNumber = 0;
let questions = 0;

for (let i = 0; i < lines.length; i++) {

    const line = lines[i].trim();

    if (!line) continue;
    if (pageFooter.test(line)) continue;

    const bareNumber = line.match(/^(\d{1,3})[.)\-–:]?$/);
    const match = bareNumber
        ? null
        : (line.match(questionPunct) || line.match(questionPlain));

    if (!match) continue;

    const number = parseInt(match[1], 10);
    const statement = match[2].trim();

    if (instructionLine.test(statement)) {
        console.log(`  ${i} INSTR  ${number} "${line.slice(0, 50)}"`);
        continue;
    }

    if (bareAnswer.test(statement)) {
        console.log(`  ${i} GABAR  ${number} "${line.slice(0, 50)}"`);
        lastNumber = number;
        continue;
    }

    const sequential =
        number > lastNumber && number <= lastNumber + 2;

    if (sequential) {
        questions++;
        lastNumber = number;
        console.log(`  ${i} OK     ${number} (last=${number}) "${line.slice(0, 60)}"`);
    } else {
        console.log(
            `  ${i} REJ    ${number} (last=${lastNumber}) "${line.slice(0, 60)}"`
        );
    }
}

console.log(`\nquestões aceites: ${questions}`);
