// =====================================================
// APLICAR RESPOSTAS DAS BROCHURAS (2019/2020 e 2025)
//
// As brochuras são compilações de exames RESOLVIDOS
// de vários anos. Aqui extraímos as secções indicadas
// em SECTIONS e associamos cada resposta à questão
// extraída correspondente (question_number), marcando a
// alternativa correcta (is_correct).
//
// Linhas com exam_id = null servem apenas de CORTE
// (fim da secção anterior); nenhuma aplicação é feita.
//
// Formatos de resposta por brochura:
//   Química   -> "Resposta C"
//   Biologia  -> "Resposta:"B""
//   Física    -> "Sol.:C"
//   Matemática-> "a resposta certa é E"
//
// Uso:  node scripts/apply_brochure_answers.mjs
// =====================================

import "dotenv/config";
import path from "path";
import { sequelize, ExtractedQuestion, ExtractedQuestionOption }
    from "../src/models/index.js";
import { default as Pdf } from "../src/services/pdfExtractionService.js";

const DIR = String.raw`D:\Admissao MZ\Exames\Respostas`;

// [ficheiro, início da secção (linha nas linhas
// não-vazias), exam_id, disciplina/prova]
//
// Linhas com exam_id = null são apenas CORTE (fim da
// secção anterior). Os números são índices das linhas
// não-vazias de scripts/dump_brochure_text.mjs.
//
// LOTE ACTUAL: 10 exames de 2017/2018/2020
// (UPLOAD_EXAMES) — exam ids 23–32.
const SECTIONS = [
    // ------------------------------------------
    // QUÍMICA (brochura_quimica)
    // ------------------------------------------
    ["Brochura_QUIMICA_2025.pdf", 3263, 31, "Química 2017"],
    ["Brochura_QUIMICA_2025.pdf", 4737, null, "corte: Química 2018"],
    ["Brochura_QUIMICA_2025.pdf", 6521, null, "corte: Química 2019"],
    ["Brochura_QUIMICA_2025.pdf", 8576, 32, "Química 2020"],
    ["Brochura_QUIMICA_2025.pdf", 10096, null, "corte: Química 2021-I"],

    // ------------------------------------------
    // BIOLOGIA
    // ------------------------------------------
    ["Brochura-de-exames-resolvidos_UEM_Biologia_2013-2025.pdf", 2783, 23, "Biologia 2017"],
    ["Brochura-de-exames-resolvidos_UEM_Biologia_2013-2025.pdf", 3852, 24, "Biologia 2018"],
    ["Brochura-de-exames-resolvidos_UEM_Biologia_2013-2025.pdf", 5117, null, "corte: Biologia 2019"],
    ["Brochura-de-exames-resolvidos_UEM_Biologia_2013-2025.pdf", 6247, 25, "Biologia 2020"],
    ["Brochura-de-exames-resolvidos_UEM_Biologia_2013-2025.pdf", 7304, null, "corte: Biologia 2021-I"],

    // ------------------------------------------
    // FÍSICA
    // A brochura NÃO tem secção de 2017 (salta de
    // 2016 para 2018), por isso o exame de Física
    // 2017 (exam 26) fica sem respostas.
    // ------------------------------------------
    ["BROCHURA-FISICA-RESOLUCAO-2.pdf", 6433, 27, "Física 2018"],
    ["BROCHURA-FISICA-RESOLUCAO-2.pdf", 8095, null, "corte: Física 2019"],

    // ------------------------------------------
    // MATEMÁTICA
    // ------------------------------------------
    ["MAematica-brochura_exames_2013_2025-4-1-1.pdf", 6134, 28, "Matemática 2017"],
    ["MAematica-brochura_exames_2013_2025-4-1-1.pdf", 8057, 29, "Matemática 2018"],
    ["MAematica-brochura_exames_2013_2025-4-1-1.pdf", 10027, null, "corte: Matemática 2019"],
    ["MAematica-brochura_exames_2013_2025-4-1-1.pdf", 12414, 30, "Matemática I 2020"],
    ["MAematica-brochura_exames_2013_2025-4-1-1.pdf", 14814, null, "corte: Matemática 2020B"],
    ["MAematica-brochura_exames_2013_2025-4-1-1.pdf", 17697, null, "corte: Matemática I 2021"]
];

// Padrões de resposta (todos em linha própria ou no
// fim da resolução)
const RESPONSE_PATTERNS = [
    // Colchetes/parêntesis opcionais em volta da
    // letra: a brochura de Física escreve
    // "Sol.:[D]" e "Resposta:“B”".
    /resposta\s*:\s*["“”]?\s*[\[(]?\s*([A-E])\b/i,
    /resposta\s+([A-E])\b/i,                  // Resposta C
    /^sol\.?\s*:\s*\[?\s*([A-E])\b/i,         // Sol.:C
    // "Sol.:B" na Física pode aparecer colado ao
    // fim de uma linha de conta ("=3KJ Sol.:B")
    // ou com colchetes (";Sol.:[D]"), por isso
    // sem âncora e com "[" opcional:
    /[^a-z]sol\.?\s*:\s*\[?\s*([A-E])\b/i,     // ...Sol.:[C]
    /res\s*p?\s*ost\s*a\s*certa\s*[éeáàâ]\s*([A-E])\b/i, // resposta certa é E
    /alternativa\s*correcta\s*[ée]\s*([A-E])/i,  // alternativa correcta é B
    // Matemática: "Aresp ostaéB" / "...certaáB."
    // (a brochura usa á/à/é/ê/está errado no PDF)
    /res\s*p?\s*ost\s*a\s*(?:certa)?\s*[éeáàâ]\s*([A-E])\b/i,
    // Matemática: "...aalternativa D." / "éalternativa"
    // (letra no fim da linha; "aalternativaA não está
    // certa" fica de fora porque exige ponto/fim)
    /alternativa\s*([A-E])\.?\s*$/i,
    // ---- tolerâncias a typos/formatos pontuais ----
    // "Logo, aresp ostacorrectaéB."
    /correcta\s*[éeáàâ]\s*([A-E])/i,
    // "AalternativaBéverdadeirap ois..." (só a
    // verdadeira; "é falsa" não casa)
    /alternativa\s*([A-E])\s*[éeáàâ]\s*verdadeira/i,
    // "a resp osta mais próxima a esta é E."
    /a\s*esta\s*[éeáàâ]\s*([A-E])/i,
    // "Respoata D" (typo da brochura de Química:
    // o 's' virou 'a')
    /respo[as]ta\s*:?\s*([A-E])\b/i,
    // "certaéaltenativaE." ("alternativa" sem o r)
    /certa\s*[éeáàâ]\s*a?\s*l?tenativa\s*([A-E])/i,
    // "alternativacertaD." (sem "é")
    /alternativa\s*certa\s*([A-E])/i,
    // "certaéDvisto…" / "certaséD." / "Logo,
    // aalternativacertaéB." — o "certa" pode ter
    // plural. SEM /i na letra: nas brochuras a
    // "certa é a alternativa …" tem minúscula e
    // não é resposta.
    /(?:certa|Certa|CERTA|correcta|Correcta|CORRECTA)\s*s?\s*[éeáàâ]\s*([A-E])/,
    // "A resposta correta é a C. metanal." (Química)
    /(?:correta|Correta|CORRETA)\s*[éeáàâ]\s*(?:a\s+|o\s+)?([A-E])(?![a-zà-ÿ])/,
    // ---- Física: "Sol.E" sem dois-pontos e o typo
    // "S0l.:B" (o "l" saiu como zero) — a linha
    // tem de TERMINAR na letra para não apanhar
    // "resolu…" do texto corrido
    /s[0o]l\.?\s*:?\s*\[?\s*([A-E])\s*$/i
];

// Início de questão: "12." / "12)" no início.
// O ponto/parêntesis é OBRIGATÓRIO: linhas de conta
// como "56 g de Fe 32 g de S 88 g de FeS" eram
// aceites como cabeçalho e quebravam a progressão
// monotónica (todos os números seguintes rejeitados).
// A linha deve ser longa o suficiente para não
// apanhar "10 minutos"; linhas curtas só "12.".
const QUESTION_START = /^(\d{1,3})[.)]/;

// --------------------------------------------
// "3Osprotozoários..." — a brochura de Biologia
// escreve o número COLADO ao enunciado, sem ponto
// nem parênteses (54 dos 59 cabeçalhos de 2017).
// Só se aceita letra maiúscula imediatamente após
// o número e uma linha longa (o texto corrido
// começa com maiúscula), com protecção contra os
// cabeçalhos de página ("2Resolução comentada de
// exames de admissão") e valores ("12V.A corrente").
// --------------------------------------------
const RESERVED = /(resol|correc|comentad|p[áa]gina)/i;

const tightHeader = (line, relaxed) => {
    const minLen = relaxed ? 20 : 40;
    if (line.length < minLen || RESERVED.test(line)) {
        return null;
    }
    return line.match(/^(\d{1,3})(?=[A-ZÁÉÍÓÚÂÊÔÃÕÀÇ])/);
};

// A brochura de Biologia escreve cabeçalhos "N" +
// texto (sem ponto) e também números SOZINHOS na
// linha. Só para este ficheiro: nas outras brochuras
// os números solitários aparecem em fórmulas e
// contaminavam a progressão (perdia-se 12 respostas).
const BIO_BROCHURE =
    "Brochura-de-exames-resolvidos_UEM_Biologia_2013-2025.pdf";

const cache = new Map();

const getLines = async (file) => {
    if (!cache.has(file)) {
        const { text } = await Pdf.readPdf(
            path.join(DIR, file)
        );
        cache.set(
            file,
            text.split("\n").map(l => l.trim()).filter(Boolean)
        );
    }
    return cache.get(file);
};

const extractAnswers = (lines, start, end, relaxed) => {

    const answers = {};
    let current = null;

    // Progressão monotónica: as resoluções contêm
    // listas numeradas ("1. Não acende...") que
    // reatribuiriam "current" a números errados.
    // Só aceitamos número de questão maior do que o
    // último já respondido.
    let lastAnswered = 0;

    for (let i = start; i < end; i++) {

        const line = lines[i];

        if (!line) {
            continue;
        }

        // Linhas com "N." + texto. O limite é baixo
        // (>=4) porque a brochura de Matemática 2020B
        // escreve o cabeçalho como "1.Onúmero" (9
        // caracteres). A segurança contra falsos
        // positivos vem da guarda sequencial abaixo.
        const isLongLine = line.length >= 4;

        let match = null;

        if (isLongLine) {
            match =
                line.match(QUESTION_START) ||
                tightHeader(line, relaxed);
        } else {
            match = line.match(/^(\d{1,3})[.)]$/);

            // Número SOZINHO + enunciado na linha seguinte
            // (só na brochura de Biologia, ver BIO_BROCHURE)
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

        // "56 g/L ..." e similares não têm pontuação;
        // com QUESTION_START restrito já não entram,
        // mas mantém-se a guarda de número plausível.

        if (match) {
            const number = parseInt(match[1], 10);

            // Só avança se for o PRÓXIMO número da
            // sequência. Tolerância +6 para cabeçalhos
            // não detectados (ex.: 50→55 na brochura de
            // Matemática); os falsos saltos de linhas de
            // resolução observados são de +12 ou mais
            // ("37.Poroutrolado...", "56 g de Fe...").
            const maxNext = (current ?? 0) + 6;

            const accept = current === null
                // primeiro cabeçalho da secção: qualquer
                // número plausível
                ? number >= 1 && number <= 60
                // depois: só o próximo da sequência
                : number > current && number <= maxNext;

            if (accept) {
                current = number;
                if (process.env.VERBOSE) {
                    console.log(
                        `H ${i}: current=${number} ` +
                        `"${line.slice(0, 50)}"`
                    );
                }
            } else if (process.env.VERBOSE) {
                console.log(
                    `h ${i}: REJ ${number} ` +
                    `(cur=${current}) "${line.slice(0, 40)}"`
                );
            }
        }

        // A brochura de Matemática por vezes põe a
        // letra na LINHA SEGUINTE ("...aalternativa"
        // + "C."). Nesse caso junta-se a próxima linha,
        // desde que ela seja curta e a actual termine
        // "em aberto" (acaba em alternativa/é).
        const openEnd =
            /(?:alternativa|resp\s*ost\s*a?|certa)\s*[éeáàâ]?\s*$/i;

        const nextLine = lines[i + 1] ?? "";
        const merged =
            openEnd.test(line) && nextLine.length <= 10
                ? `${line} ${nextLine}`
                : null;

        const tryText = (raw) => {
            // As brochuras trazem acentos tanto
            // compostos (é) como decompostos (e+U+0301);
            // sem NFC os padrões [éeáàâ] falham a meio.
            const text = raw.normalize("NFC");

            for (const pattern of RESPONSE_PATTERNS) {
                const found = text.match(pattern);
                if (found && current !== null) {
                    if (!answers[current]) {
                        answers[current] =
                            found[1].toUpperCase();
                        lastAnswered = current;
                        if (process.env.VERBOSE) {
                            console.log(
                                `A ${i}: q=${current} -> ` +
                                `${answers[current]} "${text.slice(0, 45)}"`
                            );
                        }
                    }
                    return true;
                }
            }
            return false;
        };

        // Primeiro a linha; só se ela não produzir
        // resposta é que se experimenta a fusão.
        if (!tryText(line) && merged) {
            tryText(merged);
        }
    }

    return answers;
};

// =====================================
// CABEÇALHOS DA BROCHURA (nº -> texto)
//
// A brochura de Física 2019 SALTA questões em
// relação ao enunciado (brochura 35 = exame 36), por
// isso o mapeamento exame->resposta é feito por
// TEXTO, não por número. Devolve {n: texto normalizado}.
// =====================================

const normText = (s) =>
    s.toLowerCase()
        .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]/g, "");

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

        // Número solitário + enunciado seguinte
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

// Correspondência por prefixo (pontuação) entre
// enunciado e cabeçalho da brochura.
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

// =====================================
// ALINHAMENTO DE SEQUÊNCIA (monótono)
//
// A brochura de Física 2019 tem numeração diferente do
// enunciado (falta questões e o desvio cresce). Em vez
// de casar questão-a-questão em isolado (threshold
// frágil), alinhamos as DUAS sequências por programação
// dinâmica: cada questão do exame vai ao cabeçalho da
// brochura mais próximo, mantendo a ordem.
// Devolve Map<exam_number, brochure_number>.
// =====================================

const alignSequences = (examQuestions, headers) => {

    const broNos = Object.keys(headers)
        .map(Number)
        .sort((a, b) => a - b);

    const m = examQuestions.length;
    const n = broNos.length;

    // score[i][j] = melhor pontuação de alinhamento
    // das primeiras i questões com j cabeçalhos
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

            // avançar só na brochura (questão do exame
            // sem contraparte: "anulada", não resolvida)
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

                // bónus pequeno para a correspondência
                // "directa" (números iguais) — desempata
                // em ementas genéricas curtas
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

            // avançar só no exame (questão sem resposta
            // na brochura)
            if (i < m) {
                if (dp[i + 1][j] < dp[i][j]) {
                    dp[i + 1][j] = dp[i][j];
                    back[i + 1][j] = "E";
                }
            }
        }
    }

    // reconstruir a partir do fim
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

// =====================================
// MAIN
// =====================================

const report = [];

for (const [file, start, examId, label] of SECTIONS) {

    // Apenas limite de secção (sem aplicação)
    if (examId === null) {
        continue;
    }

    const lines = await getLines(file);

    // O fim da secção é o início da PRÓXIMA secção
    // da mesma brochura (os cabeçalhos internos
    // "Correcção do exame..." cortavam cedo demais).
    // Saltam-se 2 linhas de cabeçalho.
    const nextStart = SECTIONS
        .filter(([f, s]) => f === file && s > start)
        .map(([, s]) => s)
        .sort((a, b) => a - b)[0] ?? Number.MAX_SAFE_INTEGER;

    const answers = extractAnswers(
        lines,
        start + 1,
        Math.min(nextStart, lines.length),
        file === BIO_BROCHURE
    );

    // Cabeçalhos da secção -> mapeamento por texto
    const headers = buildHeaders(
        lines,
        start + 1,
        Math.min(nextStart, lines.length),
        file === BIO_BROCHURE
    );

    const numbers = Object.keys(answers)
        .map(Number)
        .sort((a, b) => a - b);

    console.log(
        `\n=== ${label} (exam ${examId}): ` +
        `${numbers.length} respostas ` +
        `[${numbers[0] ?? "?"}-${numbers[numbers.length - 1] ?? "?"}] | ` +
        `cabeçalhos: ${Object.keys(headers).length}`
    );

    // ------------------------------------------
    // APLICAR ÀS QUESTÕES EXTRAÍDAS
    // ------------------------------------------

    const questions = await ExtractedQuestion.findAll({
        where: { exam_id: examId },
        include: [{ model: ExtractedQuestionOption, as: "options" }],
        order: [["question_number", "ASC"]]
    });

    // Alinhamento exame <-> brochura por texto
    const alignMap = alignSequences(questions, headers);

    let aligned = 0;
    for (const [en, bn] of alignMap) {
        if (en !== bn) aligned++;
    }
    console.log(
        `  alinhamento: ${alignMap.size} mapeadas, ` +
        `${aligned} com nº diferente`
    );

    if (process.env.VERBOSE) {
        for (const [en, bn] of alignMap) {
            if (en !== bn) {
                const q = questions.find(
                    item => item.question_number === en
                );
                console.log(
                    `  M ${en}->${bn} | ` +
                    `${(q?.statement || "").slice(0, 60)}` +
                    ` || bro: ${(headers[bn] || "").slice(0, 60)}`
                );
            }
        }
    }

    let applied = 0;
    let noMatch = [];
    let noAnswer = [];

    for (const question of questions) {

        // Mapeamento por ALINHAMENTO DE SEQUÊNCIA
        // (a brochura pode ter numeração diferente do
        // enunciado). Fallback: o número directo.
        const brocha =
            alignMap.get(question.question_number) ??
            question.question_number;

        const letter = answers[String(brocha)];

        if (!letter) {
            noAnswer.push(question.question_number);

            // A brochura não tem resposta para esta
            // questão: limpa marcações antigas para a
            // questão não ficar com uma resposta
            // "fantasma" de uma execução anterior (a
            // revisão manual é o fallback).
            for (const option of question.options) {
                if (option.is_correct) {
                    option.is_correct = false;
                    await option.save();
                }
            }

            if (process.env.DEBUG) {
                console.log(
                    `  [DEBUG] exame ${question.question_number} ` +
                    `-> brochura ${brocha} | enunciado: ` +
                    `${(question.statement || "").slice(0, 70)}`
                );
            }

            continue;
        }

        const correct = question.options.find(
            option =>
                option.option_letter.toUpperCase() === letter
        );

        // Idempotente: limpa e volta a marcar
        for (const option of question.options) {
            const value = option === correct;
            if (option.is_correct !== value) {
                option.is_correct = value;
                await option.save();
            }
        }

        if (correct) {
            applied++;
        } else {
            noMatch.push(
                `${question.question_number}→${letter}`
            );
        }
    }

    console.log(
        `  aplicadas: ${applied}/${questions.length}` +
        (noAnswer.length
            ? ` | sem resposta na brochura: [${noAnswer.join(",")}]`
            : "") +
        (noMatch.length
            ? ` | letra ausente na questão: [${noMatch.join(",")}]`
            : "")
    );

    // ------------------------------------------
    // AUDIT (AUDIT=1): compara a resposta gravada com
    // a que se obtém escolhendo o cabeçalho da
    // brochura MAIS PRÓXIMO POR TEXTO, sem restrição
    // de monotonicidade. Divergências = alinhamento
    // duvidoso (cabeçalho em falta na brochura).
    // ------------------------------------------

    if (process.env.AUDIT) {

        const broNos = Object.keys(headers)
            .map(Number)
            .sort((a, b) => a - b);

        let igual = 0;
        const diverg = [];
        let semRef = 0;

        for (const question of questions) {

            let best = null;
            let bestScore = 0;

            for (const n of broNos) {
                const score = prefixScore(
                    headers[n], question.statement
                );
                if (score > bestScore) {
                    bestScore = score;
                    best = n;
                }
            }

            const want =
                best !== null && bestScore >= 40
                    ? answers[String(best)]
                    : null;

            const correct = question.options.find(
                option => option.is_correct
            );
            const got = correct
                ? correct.option_letter.toUpperCase()
                : null;

            if (!want || !got) {
                semRef++;
                continue;
            }

            if (want === got) {
                igual++;
            } else {
                diverg.push(
                    `${question.question_number}(bd=${got} ` +
                    `texto=${want}@bro${best},s${bestScore})`
                );
            }
        }

        console.log(
            `  AUDIT: iguais=${igual} ` +
            `divergentes=${diverg.length} ` +
            `sem-ref=${semRef}`
        );

        if (diverg.length) {
            console.log(`    ${diverg.join(" | ")}`);
        }
    }

    // ------------------------------------------
    // AUDIT=2: oráculo mais forte — localiza o texto
    // do enunciado em QUALQUER linha da secção da
    // brochura (não só nos cabeçalhos detectados) e
    // lê o número do cabeçalho anterior. Depois
    // compara a resposta da BD com a resposta desse
    // número. Divergências = resposta errada.
    // ------------------------------------------

    if (process.env.AUDIT === "2") {

        const end = Math.min(nextStart, lines.length);

        const solo = /^(\d{1,3})[.)]$/;
        const withText = /^(\d{1,3})[.)]\s*(\S.*)$/;

        // número -> linha do cabeçalho
        const hIdx = {};

        for (let i = start + 1; i < end; i++) {

            const line = lines[i] ?? "";
            const m2 = line.match(withText);
            const m1 = line.match(solo);
            const t = tightHeader(line, file === BIO_BROCHURE);

            let m4 = null;
            if (!m2 && !m1 && !t && file === BIO_BROCHURE) {
                const bare = line.match(/^\d{1,3}$/);
                const nextLine = lines[i + 1] ?? "";
                if (
                    bare &&
                    nextLine.length >= 15 &&
                    /^[A-Za-zÀ-ÿ\"“'«(]/.test(nextLine)
                ) {
                    m4 = bare;
                }
            }

            let n = null;
            let from = i + 1;

            if (m2) {
                n = parseInt(m2[1], 10);
                from = i;
            } else if (m1) {
                n = parseInt(m1[1], 10);
            } else if (t) {
                n = parseInt(t[1], 10);
                from = i;
            } else if (m4) {
                n = parseInt(m4[0], 10);
            }

            if (n && n >= 1 && n <= 70 && hIdx[n] === undefined) {
                hIdx[n] = { line: i, text: normText(
                    lines.slice(from, from + 4).join(" ")
                ).replace(/^\d+/, "").slice(0, 120) };
            }
        }

        const normLines = [];
        for (let i = start + 1; i < end; i++) {
            normLines[i] = normText(lines[i] ?? "");
        }

        let igual = 0;
        const diverg = [];
        let semRef = 0;

        for (const question of questions) {

            let bestLine = -1;
            let bestScore = 0;

            for (let i = start + 1; i < end; i++) {
                const score = prefixScore(
                    normLines[i] ?? "", question.statement
                );
                if (score > bestScore) {
                    bestScore = score;
                    bestLine = i;
                }
            }

            if (bestLine < 0 || bestScore < 45) {
                semRef++;
                continue;
            }

            let truth = null;
            for (const n of Object.keys(hIdx)) {
                const idx = hIdx[n].line;
                if (
                    idx <= bestLine &&
                    (truth === null || idx > hIdx[truth].line)
                ) {
                    truth = parseInt(n, 10);
                }
            }

            const want = truth === null
                ? null
                : answers[String(truth)];

            const correct = question.options.find(
                option => option.is_correct
            );
            const got = correct
                ? correct.option_letter.toUpperCase()
                : null;

            if (!want || !got) {
                semRef++;
                continue;
            }

            if (want === got) {
                igual++;
            } else {
                diverg.push(
                    `${question.question_number}(bd=${got} ` +
                    `texto=${want}@bro${truth},s${bestScore})`
                );
            }
        }

        console.log(
            `  AUDIT2: iguais=${igual} ` +
            `divergentes=${diverg.length} ` +
            `sem-ref=${semRef}`
        );

        if (diverg.length) {
            console.log(`    ${diverg.join(" | ")}`);
        }
    }

    report.push({
        label, examId, applied,
        total: questions.length,
        noAnswer, noMatch
    });
}

// =====================================
// RESUMO
// =====================================

console.log("\n========== RESUMO ==========");

let totalApplied = 0;
let totalQuestions = 0;

for (const item of report) {
    totalApplied += item.applied;
    totalQuestions += item.total;

    const flag =
        item.applied === 0 ? " ⚠ SEM RESPOSTAS" : "";
    const missing =
        item.total - item.applied > 0
            ? ` (${item.total - item.applied} por rever)`
            : "";

    console.log(
        ` ${item.label.padEnd(14)} ` +
        `${item.applied}/${item.total}${missing}${flag}`
    );
}

console.log(
    `\nTOTAL: ${totalApplied}/${totalQuestions} questões com resposta`
);

await sequelize.close();

const failed = report.some(item => item.applied === 0);
process.exit(failed ? 1 : 0);
