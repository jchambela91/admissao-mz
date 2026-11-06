// =====================================================
// LEITOR DE GABARITOS (3 FORMATOS)
//
// O parseAnswerKey do PdfExtractionService só lê
// linhas isoladas "12 C". Os cadernos reais usam
// outros formatos:
//
//   A) "Questão 12 | Resposta: C"
//   B) "Pergunta 12" ... "RESPOSTA D — ..."
//   C) grelha "1 A 2 C 3 B ..."
//
// Só regista uma letra por questão e nunca inventa
// respostas: números sem letra ficam de fora.
// =====================================================

const MIN_ANSWERS = 5;

export const parseAnswerKeyText = (text) => {

    const answers = {};

    const source = String(text || "");

    const record = (number, letters) => {

        const unique = [...new Set(letters)];

        if (
            number >= 1 &&
            number <= 200 &&
            unique.length === 1 &&
            !(number in answers)
        ) {
            answers[number] = unique[0];
        }

    };


    // Formato A: "Questão 12 | Resposta: C"
    for (const match of source.matchAll(
        /Quest[ãa]o\s+(\d{1,3})\s*\|\s*Resposta:\s*([^\n]{0,40})/gi
    )) {
        record(Number(match[1]), match[2].match(/[A-E]/g) || []);
    }


    // Formato B: "Pergunta 12" … "RESPOSTA D — …"
    for (const match of source.matchAll(
        /(?:Pergunta|Quest[ãa]o|QUEST[ÃA]O|Item)\s*(\d{1,3})[\s\S]{0,400}?RESPOSTA\s*[:—–-]?\s*([A-E])(?![A-Za-zÀ-ÿ])/gi
    )) {
        record(Number(match[1]), [match[2].toUpperCase()]);
    }


    if (Object.keys(answers).length >= MIN_ANSWERS) {
        return answers;
    }


    // Formato C: grelha "1 A 2 C 3 B …"
    for (const match of source.matchAll(
        /(?:^|[\s|(])(\d{1,3})\s*[.)\-–:]\s*([A-E])(?=[\s|,;)]|$)/gm
    )) {
        record(Number(match[1]), [match[2]]);
    }


    return answers;

};

export default parseAnswerKeyText;
