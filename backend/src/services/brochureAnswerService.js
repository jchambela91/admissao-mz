import path from "path";

import PdfExtractionService
    from "./pdfExtractionService.js";

// =====================================================
// BROCHURAS DE RESPOSTAS — LEITURA PARTILHADA
//
// As brochuras são compilações de exames RESOLVIDOS de
// vários anos ("Exame de Química - 2013",
// "Resolução…Biologia2021-I", ...). Aqui mora a lógica
// de:
//   1. detectar as SECÇÕES (disciplina + ano + variante)
//      a partir dos cabeçalhos do PDF;
//   2. extrair as respostas de cada secção
//      ("Resposta C", "Sol.:B", "a resposta certa é E"…);
//   3. alinhar a numeração da brochura com a do enunciado
//      (a brochura por vezes falta/resalta questões) e
//      marcar as alternativas correctas.
//
// Extraído de scripts/apply_brochure_answers.mjs para
// ser usado pelo upload em massa (bulkUploadService).
// =====================================================

// ----------------------------------------------
// NORMALIZAÇÃO
// ----------------------------------------------

// As brochuras trazem acentos compostos e decompostos.
const norm = (s) =>
    (s || "")
        .normalize("NFC")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");

const normText = (s) =>
    norm(s).replace(/[^a-z0-9]/g, "");

// ----------------------------------------------
// DISCIPLINAS CONHECIDAS (para cabeçalhos e ficheiros)
// ----------------------------------------------

const DISCIPLINES = [
    "matematica",
    "fisica",
    "quimica",
    "biologia",
    "portugues",
    "ingles",
    "historia",
    "geografia",
    "filosofia",
    "geologia",
    "frances"
];

// Procura a disciplina numa linha/texto. Devolve a
// disciplina normalizada ou null.
export const findDiscipline = (text) => {
    const flat = normText(text);

    for (const d of DISCIPLINES) {
        if (flat.includes(d)) {
            return d;
        }
    }

    return null;
};

// ----------------------------------------------
// VARIANTES (I / II / III / IV)
//
// Formatos observados:
//   "Quimica I - 2021"      (romano antes do ano)
//   "Matemática - I"         (capa do enunciado)
//   "Biologia2021-I"        (romano depois do ano)
//   "ExameMatemáticade2020A" (letra colada ao ano)
//   "Matemática I I Ide2022" (romano com espaços)
// As letras A/B/C/D são a MESMA prova em ordem:
//   A = I, B = II, C = III, D = IV.
// ----------------------------------------------

const LETTER_TO_ROMAN = {
    a: "I",
    b: "II",
    c: "III",
    d: "IV"
};

// Devolve a variante canónica ("I".."IV") ou null.
export const findVariant = (line) => {

    // norm() deixa minúsculas, por isso os romanos
    // também: "Matemática I I Ide2022" -> " iii ".
    const flat = norm(line)
        .replace(/\bi\s+i\s+i\b/g, " iii ")
        .replace(/\bi\s+i\b/g, " ii ")
        .replace(/\s+/g, " ");

    // Romano colado ao fim do nome da disciplina,
    // antes do ano: "quimica i - 2021", "matematicaiii
    // de 2022", "matemática ii de 2023".
    for (const d of DISCIPLINES) {
        const idx = flat.indexOf(d);
        if (idx === -1) {
            continue;
        }

        const after = flat.slice(idx + d.length);
        const m = after.match(/^\s*(iv|iii|ii|i)(?=\s|$|-|–|d)/);
        if (m) {
            return m[1].toUpperCase();
        }
    }

    // Letra/romano depois do ano: "2021-I", "2020A".
    const m = flat.match(
        /(?:19|20)\d{2}\s*[-–—]?\s*(iv|iii|ii|i|[abcd])(?![a-zà-ÿ])/g
    );

    if (m && m.length > 0) {
        const last = m[m.length - 1]
            .match(/(?:19|20)\d{2}\s*[-–—]?\s*(iv|iii|ii|i|[abcd])(?![a-zà-ÿ])$/)[1];

        return /^[abcd]$/.test(last)
            ? LETTER_TO_ROMAN[last]
            : last.toUpperCase();
    }

    return null;
};

// ----------------------------------------------
// DETECÇÃO DE SECÇÕES DA BROCHURA
//
// Um cabeçalho de secção é uma linha que:
//   - contém "exame" (mesmo colado: "Examede…");
//   - contém um ano 19xx/20xx NÃO seguido de dígito
//     (elimina o sumário, onde o ano vem colado ao
//     número da página: "…de20131");
//   - não é a capa com intervalo "(2013–2025)";
//   - repete a chave (disciplina, ano, variante) já
//     vista há menos de 20 linhas ("Correcção do
//     exame…" logo a seguir ao cabeçalho).
// ----------------------------------------------

const SECTION_MIN_GAP = 20;

export const detectSections = (lines, brochureSubject) => {

    const sections = [];

    for (let i = 0; i < lines.length; i++) {

        const raw = (lines[i] || "").normalize("NFC");

        if (raw.length > 140) {
            continue;
        }

        // Cabeçalhos de exames oficiais ("Exame de Química
        // - 2013") e também os guias de correcção gerados
        // pela app ("Filosofia - UEM 2020"), que não usam
        // a palavra "Exame".
        const examHeader = /exame/i.test(raw);

        const guideHeader =
            /(?:guia|correc|corre[cç]|respostas|gabarito|universidade|admiss[aã]o|\buem\b)/i
                .test(raw);

        if (!examHeader && !guideHeader) {
            continue;
        }

        // Um cabeçalho de guia é curto e não começa por uma
        // questão. Isto evita que uma frase do enunciado que
        // mencione a universidade e um ano abra uma secção.
        if (
            !examHeader &&
            (raw.length > 80 || /^\d{1,3}[.)]\s/.test(raw))
        ) {
            continue;
        }

        // SUMÁRIO: a linha traz reticências ("Exame de
        // Química - 2013 ....... 6") ou a linha seguinte
        // é só pontos + página (caso da Física, onde o
        // número da página parte para a linha seguinte).
        if (/\.{2,}/.test(raw)) {
            continue;
        }

        if (/^\.{3,}\s*\d*$/.test(lines[i + 1] ?? "")) {
            continue;
        }

        // SUMÁRIO com o número da página colado ao ano
        // ("…de20131", "…de2020A95").
        if (
            /(?:19|20)\d{2}[A-Za-zÀ-ÿ]?\d+\s*$/.test(raw)
        ) {
            continue;
        }

        // Ano não seguido de dígito ("2013" de
        // "…Biologia2013", mas não o "2013" de
        // "…de20131" do sumário).
        const yearMatch =
            raw.match(/(?:19|20)\d{2}(?!\d)/);

        if (!yearMatch) {
            continue;
        }

        const year = Number(yearMatch[0]);

        if (year < 2000 || year > 2035) {
            continue;
        }

        const subject =
            findDiscipline(raw) ?? brochureSubject ?? null;

        // Um guia de correcção sem disciplina no cabeçalho
        // pode ser identificado pelo nome do ficheiro; sem
        // qualquer disciplina não há como associar o exame.
        if (!subject) {
            continue;
        }

        const variant = findVariant(raw);

        // Chave repetida logo abaixo = cabeçalho
        // interno ("Exame de Matemática I de 2021" +
        // "Correcção do exame…" na linha seguinte),
        // mantém-se o primeiro. A variante é ignorada
        // aqui: a correcção vem logo a seguir e às
        // vezes traz a variante de outra forma.
        const duplicate = sections.find(
            (s) =>
                s.subject === subject &&
                s.year === year &&
                i - s.lineIndex < SECTION_MIN_GAP
        );

        if (duplicate) {
            continue;
        }

        sections.push({
            subject,
            year,
            variant,
            lineIndex: i,
            label:
                `${subject ? subject[0].toUpperCase() + subject.slice(1) : "?"}` +
                `${variant ? " " + variant : ""} ${year}`
        });
    }

    // Limites: o fim de uma secção é o início da
    // seguinte (na mesma brochura).
    for (let i = 0; i < sections.length; i++) {
        sections[i].endIndex =
            i + 1 < sections.length
                ? sections[i + 1].lineIndex
                : lines.length;
    }

    return sections;
};

// ----------------------------------------------
// LEITURA DE UMA BROCHURA COMPLETA
// ----------------------------------------------

export const readBrochure = async (filePath, originalName = null) => {

    const { text } =
        await PdfExtractionService.readPdfOffThread(filePath);

    const lines = text
        .split("\n")
        .map((l) => l.trim().normalize("NFC"))
        .filter(Boolean);

    // Disciplina da brochura: primeiro pelo nome ORIGINAL
    // do ficheiro (o do utilizador), senão linha-a-linha
    // do começo do texto (o título manda, não o prefácio).
    const fileName =
        path.basename(originalName ?? filePath)
            .replace(/\.pdf$/i, "");

    let brochureSubject = findDiscipline(fileName);

    if (!brochureSubject) {
        for (let i = 0; i < Math.min(lines.length, 40); i++) {
            brochureSubject = findDiscipline(lines[i]);
            if (brochureSubject) break;
        }
    }

    const sections = detectSections(lines, brochureSubject);

    return { lines, sections, brochureSubject };
};

// ----------------------------------------------
// PADRÕES DE RESPOSTA
//
// Todos da brochura real:
//   Química    -> "Resposta C"
//   Biologia   -> "Resposta:"B""
//   Física     -> "Sol.:C" / "Sol.:[D]" / "S0l.:B"
//   Matemática -> "a resposta certa é E"
// ----------------------------------------------

const RESPONSE_PATTERNS = [
    // Guias gerados pela app: "[CORRECTA] B) Tales de Mileto".
    /^[\[(]\s*(?:correcta|correta)\s*[\])]\s*\(?\s*([A-E])\b/i,
    /resposta\s*:\s*["“”]?\s*[\[(]?\s*([A-E])\b/i,
    /resposta\s+([A-E])\b/i,
    /^sol\.?\s*:\s*\[?\s*([A-E])\b/i,
    /[^a-z]sol\.?\s*:\s*\[?\s*([A-E])\b/i,
    /res\s*p?\s*ost\s*a\s*certa\s*[éeáàâ]\s*([A-E])\b/i,
    /alternativa\s*correcta\s*[ée]\s*([A-E])/i,
    /res\s*p?\s*ost\s*a\s*(?:certa)?\s*[éeáàâ]\s*([A-E])\b/i,
    /alternativa\s*([A-E])\.?\s*$/i,
    /correcta\s*[éeáàâ]\s*([A-E])/i,
    /alternativa\s*([A-E])\s*[éeáàâ]\s*verdadeira/i,
    /a\s*esta\s*[éeáàâ]\s*([A-E])\b/i,
    /respo[as]ta\s*:?\s*([A-E])\b/i,
    /certa\s*[éeáàâ]\s*a?\s*l?tenativa\s*([A-E])/i,
    /alternativa\s*certa\s*([A-E])/i,
    /(?:certa|Certa|CERTA|correcta|Correcta|CORRECTA)\s*s?\s*[éeáàâ]\s*([A-E])/,
    /(?:correta|Correta|CORRETA)\s*[éeáàâ]\s*(?:a\s+|o\s+)?([A-E])(?![a-zà-ÿ])/,
    /s[0o]l\.?\s*:?\s*\[?\s*([A-E])\s*$/i
];

const QUESTION_START = /^(\d{1,3})[.)]/;

const RESERVED = /(resol|correc|comentad|p[áa]gina)/i;

const tightHeader = (line, relaxed) => {
    const minLen = relaxed ? 20 : 40;

    if (line.length < minLen || RESERVED.test(line)) {
        return null;
    }

    return line.match(/^(\d{1,3})(?=[A-ZÁÉÍÓÚÂÊÔÃÕÀÇ])/);
};

// A brochura de Biologia escreve o número COLADO ao
// enunciado e também números solitários — só nela se
// aceitam números solitários seguidos de texto.
const RELAXED_SUBJECT = "biologia";

// ----------------------------------------------
// EXTRAIR RESPOSTAS DE UMA SECÇÃO
// ----------------------------------------------

export const extractAnswers = (lines, start, end, relaxed) => {

    const answers = {};
    let current = null;
    let lastAnswered = 0;

    for (let i = start; i < end; i++) {

        const line = lines[i];

        if (!line) {
            continue;
        }

        const isLongLine = line.length >= 4;

        let match = null;

        if (isLongLine) {
            match =
                line.match(QUESTION_START) ||
                tightHeader(line, relaxed);
        } else {
            match = line.match(/^(\d{1,3})[.)]$/);

            if (!match && relaxed) {
                const bare = line.match(/^(\d{1,3})$/);
                const next = lines[i + 1] ?? "";

                if (
                    bare &&
                    next.length >= 15 &&
                    /^[A-Za-zÀ-ÿ\"“'«(]/.test(next)
                ) {
                    match = [line, bare[1], ""];
                }
            }
        }

        if (match) {
            const number = parseInt(match[1], 10);

            // Progressão monotónica: as resoluções
            // trazem listas numeradas próprias.
            const maxNext = (current ?? 0) + 6;

            const accept = current === null
                ? number >= 1 && number <= 60
                : number > current && number <= maxNext;

            if (accept) {
                current = number;
            }
        }

        const openEnd =
            /(?:alternativa|resp\s*ost\s*a?|certa)\s*[éeáàâ]?\s*$/i;

        const nextLine = lines[i + 1] ?? "";

        const merged =
            openEnd.test(line) && nextLine.length <= 10
                ? `${line} ${nextLine}`
                : null;

        const tryText = (raw) => {
            const text = raw.normalize("NFC");

            for (const pattern of RESPONSE_PATTERNS) {
                const found = text.match(pattern);

                if (found && current !== null) {
                    if (!answers[current]) {
                        answers[current] =
                            found[1].toUpperCase();
                        lastAnswered = current;
                    }
                    return true;
                }
            }
            return false;
        };

        if (!tryText(line) && merged) {
            tryText(merged);
        }
    }

    void lastAnswered;

    return answers;
};

// ----------------------------------------------
// CABEÇALHOS DA SECÇÃO (nº -> texto normalizado)
// ----------------------------------------------

const buildHeaders = (lines, start, end, relaxed) => {

    const headers = {};
    const solo = /^(\d{1,3})[.)]$/;
    const withText = /^(\d{1,3})[.)]\s*(\S.*)$/;

    for (let i = start; i < end; i++) {

        const line = lines[i] ?? "";
        let n = null;
        let from = i + 1;

        const m2 = line.match(withText);
        const m1 = line.match(solo);
        const m3 = tightHeader(line, relaxed);

        let m4 = null;
        if (!m2 && !m1 && !m3 && relaxed) {
            const bare = line.match(/^\d{1,3}$/);
            const next = lines[i + 1] ?? "";
            if (
                bare &&
                next.length >= 15 &&
                /^[A-Za-zÀ-ÿ\"“'«(]/.test(next)
            ) {
                m4 = bare;
            }
        }

        if (m2) {
            n = parseInt(m2[1], 10);
            from = i;
        } else if (m1) {
            n = parseInt(m1[1], 10);
        } else if (m3) {
            n = parseInt(m3[1], 10);
            from = i;
        } else if (m4) {
            n = parseInt(m4[0], 10);
        }

        if (n === null || n < 1 || n > 70) continue;
        if (headers[n]) continue;

        headers[n] = normText(
            lines.slice(from, from + 4).join(" ")
        )
            .replace(/^\d+/, "")
            .slice(0, 120);
    }

    return headers;
};

// Correspondência por prefixo entre enunciado e
// cabeçalho da brochura.
const prefixScore = (headerText, statement) => {

    const probe = normText(statement).slice(0, 100);

    if (probe.length < 12 || headerText.length < 12) {
        return 0;
    }

    const len = Math.min(probe.length, headerText.length);
    let k = 0;
    while (k < len && probe[k] === headerText[k]) k++;

    return k;
};

// ----------------------------------------------
// ALINHAMENTO MONÓTONO EXAME <-> BROCHURA
//
// A brochura por vezes tem numeração diferente do
// enunciado (falta ou resalta questões). Em vez de
// casar número-a-número, alinhamos as duas sequências
// por programação dinâmica, mantendo a ordem.
// Devolve Map<exam_number, brochure_number>.
// ----------------------------------------------

export const alignSequences = (examQuestions, headers) => {

    const broNos = Object.keys(headers)
        .map(Number)
        .sort((a, b) => a - b);

    const m = examQuestions.length;
    const n = broNos.length;

    const NEG = -1e9;
    const dp = Array.from(
        { length: m + 1 },
        () => new Array(n + 1).fill(NEG)
    );
    const back = Array.from(
        { length: m + 1 },
        () => new Array(n + 1).fill(null)
    );

    dp[0][0] = 0;

    for (let i = 0; i <= m; i++) {
        for (let j = 0; j <= n; j++) {

            if (dp[i][j] === NEG) continue;

            if (j < n) {
                if (dp[i][j + 1] < dp[i][j]) {
                    dp[i][j + 1] = dp[i][j];
                    back[i][j + 1] = "B";
                }
            }

            if (i < m && j < n) {

                const score = prefixScore(
                    headers[broNos[j]],
                    examQuestions[i].statement
                );

                const bonus =
                    examQuestions[i].question_number ===
                    broNos[j]
                        ? 3
                        : 0;

                const v = dp[i][j] + score + bonus;

                if (v > dp[i + 1][j + 1]) {
                    dp[i + 1][j + 1] = v;
                    back[i + 1][j + 1] = "M";
                }
            }

            if (i < m) {
                if (dp[i + 1][j] < dp[i][j]) {
                    dp[i + 1][j] = dp[i][j];
                    back[i + 1][j] = "E";
                }
            }
        }
    }

    const map = new Map();
    let i = m;
    let j = n;

    while (i > 0 && j > 0) {
        const step = back[i][j];
        if (step === "M") {
            map.set(
                examQuestions[i - 1].question_number,
                broNos[j - 1]
            );
            i--;
            j--;
        } else if (step === "B") {
            j--;
        } else if (step === "E") {
            i--;
        } else {
            break;
        }
    }

    return map;
};

// ----------------------------------------------
// APLICAR RESPOSTAS DE UMA SECÇÃO A UM EXAME
//
// Devolve { answers, headers, alignMap, applied,
//           noAnswer, noMatch }.
// ----------------------------------------------

export const applySectionToQuestions = (
    lines,
    section,
    questions
) => {

    const relaxed =
        section.subject === RELAXED_SUBJECT;

    const start = section.lineIndex + 1;
    const end = section.endIndex;

    const answers =
        extractAnswers(lines, start, end, relaxed);

    const headers =
        buildHeaders(lines, start, end, relaxed);

    const alignMap =
        alignSequences(questions, headers);

    let applied = 0;
    const noAnswer = [];
    const noMatch = [];

    for (const question of questions) {

        const brocha =
            alignMap.get(question.question_number) ??
            question.question_number;

        const letter = answers[String(brocha)];

        if (!letter) {
            noAnswer.push(question.question_number);

            // Limpa marcações antigas: a questão não
            // pode ficar com uma resposta "fantasma".
            for (const option of question.options) {
                option.is_correct = false;
            }

            continue;
        }

        const correct = question.options.find(
            (option) =>
                option.option_letter.toUpperCase() === letter
        );

        for (const option of question.options) {
            option.is_correct = option === correct;
        }

        if (correct) {
            applied++;
        } else {
            noMatch.push(
                `${question.question_number}→${letter}`
            );
        }
    }

    return {
        answers,
        headers,
        alignMap,
        applied,
        noAnswer,
        noMatch
    };
};
