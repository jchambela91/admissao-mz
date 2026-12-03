// =====================================================
// EXAMES PUBLICADOS SEM QUESTÕES -> QUESTÕES + GABARITO
//
// Lê os PDFs já anexados a cada exame (enunciado e
// gabarito/resolução), faz OCR quando a digitalização não
// tem texto, extrai as questões e as respostas e publica o
// exame com a cotação (1 valor por questão, como nos
// restantes exames da base).
//
// Só publica quando TODAS as questões incluídas têm uma
// alternativa correcta. Questões sem resposta conhecida
// ficam de fora (nunca se inventa um gabarito).
//
// Uso:
//   node scripts/extract_empty_published.mjs              (dry-run)
//   node scripts/extract_empty_published.mjs --apply
//   node scripts/extract_empty_published.mjs --apply --exam=325
//   node scripts/extract_empty_published.mjs --apply --year=2026
// =====================================================

import "dotenv/config";
import fs from "fs";
import path from "path";
import { execFileSync } from "child_process";

import {
    sequelize,
    Exam,
    ExamDocument,
    Question,
    QuestionOption,
    ExamQuestion,
    Topic,
    Subject,
    University
} from "../src/models/index.js";

import PdfExtractionService from "../src/services/pdfExtractionService.js";
import parseAnswerKeyText from "../src/services/answerKeyParser.js";
import {
    detectSections,
    applySectionToQuestions
} from "../src/services/brochureAnswerService.js";

const APPLY = process.argv.includes("--apply");
const examArg = process.argv.find((a) => a.startsWith("--exam="));
const yearArg = process.argv.find((a) => a.startsWith("--year="));
const limitArg = process.argv.find((a) => a.startsWith("--limit="));

const ONLY = examArg ? examArg.split("=")[1].split(",").map(Number) : null;
const YEAR = yearArg ? Number(yearArg.split("=")[1]) : null;
const LIMIT = limitArg ? Number(limitArg.split("=")[1]) : null;

const SOURCE_DIRS = [
    "D:/Projectos/ADMISSAO-MZ UPLOAD FINAL/exams",
    "D:/EXAMES FINAL/_extraido"
];
const NEW_SOURCE = "D:/EXAMES FINAL/_extraido";
const UPLOADS = path.resolve("src/uploads/exams");

const OCR_DIR = path.resolve(".scratch/empty-ocr");
const PYTHON = path.resolve(".venv-ocr/Scripts/python.exe");
const REPORT = ".scratch/extract-empty-final.json";

fs.mkdirSync(OCR_DIR, { recursive: true });

const textCache = new Map();

// Índice dos PDFs de origem (enunciados/gabaritos não
// anexados ao exame), incluindo a pasta nova D:\EXAMES FINAL.
const walkPdfs = (dir, list = []) => {
    if (!fs.existsSync(dir)) return list;

    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);

        if (entry.isDirectory()) walkPdfs(full, list);
        else if (/\.pdf$/i.test(entry.name)) list.push(full);
    }

    return list;
};

const sourceFiles = SOURCE_DIRS.flatMap((dir) => walkPdfs(dir));

const fold = (v) =>
    String(v ?? "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();

const KEY_NAME = /resoluc|resolv|correc|gabarito|resposta|answer[-_ ]?key|solucao/i;
const EXAM_NAME = /enunciado|exame|prova/i;
const isTrustedAnswer = (file) =>
    file.replace(/\\/g, "/").startsWith(NEW_SOURCE) &&
    (
        KEY_NAME.test(path.basename(file)) ||
        /resolucao|resposta|gabarito|correc/i.test(path.dirname(file))
    );

const subjectKey = (name) => {
    const n = fold(name);
    const map = [
        ["biologia", "biologia"],
        ["geografia", "geografia"],
        ["historia", "historia"],
        ["portugues", "portugues"],
        ["matematica", "matematica"],
        ["quimica", "quimica"],
        ["fisica", "fisica"],
        ["filosofia", "filosofia"],
        ["frances", "frances"],
        ["ingles", "ingles"],
        ["desenho", "desenho"],
        ["musica", "musica"],
        ["teatro", "teatro"]
    ];
    return map.find(([token]) => n.includes(token))?.[1] || null;
};

const variantOf = (text) => {
    const m = String(text || "")
        .toUpperCase()
        .match(/(?:^|[^A-Z0-9])(I{1,3}|IV|V)(?![A-Z0-9])/);
    return m ? m[1] : null;
};

// Fronteira que trata "_" como separador (os nomes de
// ficheiro usam underscores: "AdmissaoMZ_UEM_2026").
const tokenRe = (token) =>
    new RegExp(`(?:^|[^a-z0-9])${token}(?![a-z0-9])`);

const uniTokens = (shortName) => {
    const u = fold(shortName);
    if (u === "uem") return { self: ["uem"], other: ["up", "acipol", "iscisa", "militar"] };
    if (u === "up") return { self: ["up"], other: ["uem", "acipol", "iscisa", "militar"] };
    if (u === "es") return { self: ["es"], other: ["uem", "up", "acipol", "iscisa", "militar"] };
    if (u.includes("militar")) return { self: ["militar"], other: ["uem", "up", "acipol", "iscisa"] };
    return { self: [u], other: [] };
};

const findSourceDoc = ({
    exam,
    subjectName,
    university,
    wantKey,
    attachedNames,
    variantHint = null,
    allowLoose = false
}) => {
    const subject = subjectKey(subjectName);
    if (!subject) return null;

    const variant = variantOf(exam.title) || variantHint;
    const uni = uniTokens(university);

    // Famílias de ficheiros: o mesmo prefixo numérico indica
    // enunciado + resolução do mesmo exame (carga original).
    const families = new Set(
        [...attachedNames]
            .map((name) => String(name).match(/^(\d{8,})/)?.[1])
            .filter(Boolean)
    );

    const scored = [];

    for (const file of sourceFiles) {
        const base = path.basename(file);
        const name = fold(base);

        if (!name.includes(String(exam.year))) continue;
        if (!name.includes(subject)) continue;
        if (attachedNames.has(base)) continue;

        const isKey =
            KEY_NAME.test(base) ||
            (wantKey && isTrustedAnswer(file));

        if (wantKey !== isKey) continue;

        const trusted = wantKey && isTrustedAnswer(file);

        if (!trusted && uni.other.some((token) => tokenRe(token).test(name))) {
            continue;
        }

        // Variante diferente no nome invalida o documento.
        const nameVariant = variantOf(name);
        if (variant && nameVariant && nameVariant !== variant) continue;

        // Só se aceita um gabarito da MESMA família de ficheiros
        // (mesmo prefixo do enunciado anexado) ou uma correcção
        // AdmissaoMZ com a variante exacta. Sem isto, um gabarito
        // de outra variante/universidade entrava no exame errado.
        const family = base.match(/^(\d{8,})/)?.[1];
        const sameFamily = family && families.has(family);
        const adminMzExact =
            /admissaomz_/i.test(base) &&
            (!variant || !nameVariant || nameVariant === variant);

        if (!sameFamily && !adminMzExact && !trusted) {
            if (!allowLoose) continue;

            // Modo tolerante (só quando falta um documento e não
            // há família de ficheiros): exige compatibilidade de
            // universidade e de variante.
            if (uni.other.some((token) => tokenRe(token).test(name))) {
                continue;
            }

            // UEM exige a marca da universidade no nome; ES/UP
            // podem ter nomes sem marca ("biologia-2025-...").
            const uniFolder = fold(university);
            const selfMarked = uni.self.some((token) => tokenRe(token).test(name));

            if (uniFolder === "uem" && !selfMarked) continue;

            if (variant && nameVariant && nameVariant !== variant) continue;
        }

        let score = 1;
        if (variant && nameVariant === variant) score += 3;
        if (uni.self.some((token) => tokenRe(token).test(name))) score += 2;
        if (/admissaomz/i.test(base)) score += 2;
        if (/resolucao|resolvido/i.test(base)) score += 1;
        if (trusted) score += 3;

        scored.push({ file, score });
    }

    if (process.env.DEBUG_MATCH) {
        console.log(`     [match] #${exam.id} variant=${variant} hint=${variantHint} loose=${allowLoose} key=${wantKey}`);
        console.log(`     [match] ${scored.slice(0, 3).map((s) => `${s.file}(${s.score})`).join(" | ")}`);
    }

    scored.sort((a, b) => b.score - a.score || a.file.length - b.file.length);
    return scored[0] || null;
};

// Um mesmo PDF de origem (ex.: brochura de 400 páginas) pode
// servir vários exames: copia-se uma vez e reutiliza-se o
// mesmo ficheiro em uploads.
const copiedSources = new Map();

const attachSourceDoc = async (exam, found, type, documents) => {
    const src = found.file;
    if (!fs.existsSync(src)) return null;

    const originalName = path.basename(src);

    // Simulação: lê o PDF de origem sem o anexar.
    if (!APPLY) {
        const document = {
            id: null,
            exam_id: exam.id,
            original_name: originalName,
            file_path: src,
            document_type: type
        };
        documents.push(document);
        return document;
    }

    let destName = copiedSources.get(src);
    let dest;

    if (destName) {
        dest = path.join(UPLOADS, destName);
    } else {
        const stamp = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
        destName = `${stamp}-${originalName.replace(/[^\w.\-]+/g, "_").slice(-80)}`;
        dest = path.join(UPLOADS, destName);
        fs.copyFileSync(src, dest);
        copiedSources.set(src, destName);
    }

    const document = await ExamDocument.create({
        exam_id: exam.id,
        file_name: destName,
        original_name: originalName,
        file_path: path.relative(process.cwd(), dest).split(path.sep).join("/"),
        file_type: "application/pdf",
        file_size: fs.statSync(dest).size,
        document_type: type,
        status: "processed"
    });

    documents.push(document);
    return document;
};


const resolvePath = (doc) => {
    const filePath = doc.file_path || doc.original_name || "";
    if (path.isAbsolute(filePath)) return filePath;
    if (filePath.startsWith("src/")) return path.resolve(filePath);
    return path.resolve("src/uploads/exams", filePath);
};

const readText = async (file) => {
    if (textCache.has(file)) return textCache.get(file);
    let result;
    try {
        result = await PdfExtractionService.readPdf(file);
    } catch (error) {
        result = { text: "", pages: 0, error: error.message };
    }
    textCache.set(file, result);
    return result;
};

// OCR de um PDF sem texto. Devolve o caminho do PDF com
// camada de texto (imagem original preservada).
const ocrPdf = (file) => {
    const base = path.basename(file);
    const cached = path.join(OCR_DIR, base);

    if (fs.existsSync(cached) && fs.statSync(cached).size > 1000) {
        return cached;
    }

    const inDir = fs.mkdtempSync(path.join(OCR_DIR, "in-"));
    const outDir = fs.mkdtempSync(path.join(OCR_DIR, "out-"));

    const copy = path.join(inDir, base);
    fs.copyFileSync(file, copy);

    try {
        execFileSync(PYTHON, ["scripts/reocr_pdfs.py", inDir, outDir], {
            stdio: "ignore",
            timeout: 20 * 60 * 1000
        });
    } catch (error) {
        return null;
    }

    const produced = path.join(outDir, base);
    if (!fs.existsSync(produced)) return null;

    fs.copyFileSync(produced, cached);
    return cached;
};

// ----------------------------------------------
// EXTRAÇÃO POR BLOCOS DE ALTERNATIVAS
//
// Muitos enunciados digitalizados perdem o número da
// questão ("1.", "41.") mas mantêm as alternativas A–E.
// Aqui cada sequência A..E é uma questão; o texto entre o
// fim da anterior e o "A." é o enunciado.
// ----------------------------------------------

const HEADER = /^(?:disciplina|duraq|dura[cç][aã]o|n[ºo]\s*quest|alternativas|ano:|instru[cç]|preencha|na folha|a m[aá]quina|p[aá]gina\s*\d|fim|resolu[cç]|resposta\b|perguntas n[ãa]o inclu|coment[áa]rio|passo a passo|passei|admiss[ãa]o mz|correc[cç][ãa]o|comiss|exame de\b|a prova tem|confira|para cada|n[ãa]o é permitido|part [a-z]\b|reading\b|text about)/i;

// Linha de grelha de respostas: "1 · B2 · D3 · C"
const ANSWER_GRID = /^(?:\d{1,3}\s*[·•:.)-]\s*[A-E]\s*)+$/i;

const CONTAMINATED = /(?:RESPOSTA\s+[A-E]\s*[—–-]|Resolu[cç][ãa]o\s*:|resposta certa \d)/i;

const splitOptionLine = (line) => {
    const markers = [...line.matchAll(/(?:^|\s)([A-E])\s*[.)\]:]\s*/g)];
    if (!markers.length) return null;

    const parts = [];
    for (let i = 0; i < markers.length; i++) {
        const m = markers[i];
        const start = m.index + m[0].length;
        const end = i + 1 < markers.length ? markers[i + 1].index : line.length;
        parts.push({
            letter: m[1].toUpperCase(),
            text: line.slice(start, end).trim()
        });
    }
    return parts;
};

const extractBlockQuestions = (raw) => {
    const lines = String(raw || "")
        .replace(/\r/g, "")
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean);

    const starts = [];

    for (let i = 0; i < lines.length; i++) {
        const parts = splitOptionLine(lines[i]);
        if (!parts || parts[0].letter !== "A") continue;

        // Tem de haver pelo menos mais uma alternativa
        // (na mesma linha ou nas 10 linhas seguintes).
        let hasMore = parts.length >= 2;

        if (!hasMore) {
            for (let j = i + 1; j <= Math.min(i + 10, lines.length - 1); j++) {
                const next = splitOptionLine(lines[j]);
                if (next && next[0].letter === "B") {
                    hasMore = true;
                    break;
                }
                if (next && next[0].letter === "A") break;
            }
        }

        if (hasMore) starts.push(i);
    }

    const questions = [];
    let previousLast = -1;

    for (let s = 0; s < starts.length; s++) {
        const start = starts[s];
        const next = starts[s + 1] ?? lines.length;

        // Enunciado: linhas entre o fim do bloco anterior e o "A."
        const statementLines = [];

        for (let i = previousLast + 1; i < start; i++) {
            const line = lines[i];

            if (HEADER.test(line)) continue;
            if (ANSWER_GRID.test(line)) continue;
            if (/^\d{1,3}\s*[.)]?\s*$/.test(line)) continue;
            if (splitOptionLine(line)) continue;
            if (line.length < 2) continue;

            statementLines.push(line);
        }

        const parts = [];
        let lastOption = null;
        let lastUsed = start;

        for (let i = start; i < next; i++) {
            const line = lines[i];
            const inline = splitOptionLine(line);

            if (inline) {
                for (const part of inline) {
                    if (!part.text) continue;
                    parts.push({ ...part });
                    lastOption = parts[parts.length - 1];
                }
                lastUsed = i;
                continue;
            }

            if (/^\d{1,3}\s*[.)]\s*\S/.test(line) && i > start + 1) break;

            if (lastOption) {
                lastOption.text = `${lastOption.text} ${line}`.trim();
                lastUsed = i;
            }
        }

        // A questão seguinte começa depois da última linha
        // realmente usada por este bloco (evita que a
        // continuação de uma alternativa entre no enunciado
        // da questão seguinte).
        previousLast = lastUsed;

        // ORDEM: aceita A..E mesmo que o OCR leia fora de
        // ordem (há provas em duas colunas); remove repetidas.
        const options = [];
        for (const part of parts) {
            if (options.some((o) => o.option_letter === part.letter)) continue;
            if (!part.text) continue;
            options.push({
                option_letter: part.letter,
                option_text: part.text,
                is_correct: null
            });
        }

        let statement = statementLines.join(" ").replace(/\s+/g, " ").trim();

        // O primeiro bloco pode arrastar o cabeçalho da prova.
        // Corta-se no último início de questão numerada.
        if (questions.length === 0) {
            const starts = [...statement.matchAll(
                /(?:^|\s)(\d{1,3})\s*[.)]\s*/g
            )].filter((m) => {
                const n = Number(m[1]);
                return n >= 1 && n <= 120;
            });

            if (starts.length) {
                const last = starts[starts.length - 1];
                statement = statement
                    .slice(last.index + last[0].length)
                    .trim();
            }
        }

        if (CONTAMINATED.test(statement)) continue;

        // Número no início do enunciado ("41. ...", "41 ...").
        let number = null;
        const numbered = statement.match(/^(\d{1,3})\s*[.)\-–:]?\s+(.+)$/);
        if (numbered) {
            number = Number(numbered[1]);
            statement = numbered[2].trim();
        }

        if (statement.length < 12) continue;
        if (options.length < 3) continue;

        questions.push({
            question_number: number,
            statement,
            options,
            _order: questions.length
        });
    }

    return questions;
};

// ----------------------------------------------
// EXTRAÇÃO DE RESPOSTAS
// ----------------------------------------------

const addAnswers = (target, found) => {
    for (const [number, letter] of Object.entries(found || {})) {
        if (!(number in target)) target[number] = letter;
    }
};

const collectAnswers = (text) => {
    const answers = {};

    // "Questão 12 | Resposta: C" (correcções AdmissaoMZ)
    for (const match of text.matchAll(
        /Quest[ãa]o\s+(\d{1,3})\s*\|?\s*Resposta\s*:\s*([A-E])\b/gi
    )) {
        if (!(match[1] in answers)) answers[match[1]] = match[2].toUpperCase();
    }

    // Grelhas "41 · E 42 · B 43 · E ..." (Passei)
    for (const line of text.split("\n")) {
        const pairs = [...line.matchAll(
            /(\d{1,3})\s*[·•.\-–:]\s*([A-E])(?![A-Za-zÀ-ÿ])/g
        )];

        if (pairs.length < 3) continue;

        for (const pair of pairs) {
            const n = pair[1];
            if (!(n in answers)) answers[n] = pair[2].toUpperCase();
        }
    }

    // "A resposta correta é a A" dentro do bloco "N."
    const blocks = text.split(/\n(?=\d{1,3}\s*[.)]\s)/);
    for (const block of blocks) {
        const n = block.match(/^(\d{1,3})\s*[.)]/);
        if (!n) continue;

        const found = block.match(
            /(?:resposta|alternativa)\s*(?:correta|certa|correcta)\s*(?:é|e|:)\s*(?:a\s+|o\s+)?([A-E])\b/i
        );

        if (found && !(n[1] in answers)) {
            answers[n[1]] = found[1].toUpperCase();
        }
    }

    // Formatos conhecidos do parser genérico.
    addAnswers(answers, parseAnswerKeyText(text));
    addAnswers(answers, PdfExtractionService.parseAnswerKey(text));

    // "Resposta: C" logo após o número na mesma linha
    for (const match of text.matchAll(
        /(?:^|\n)\s*(\d{1,3})\s*[.)]?\s*(?:Resposta|Resp\.?)\s*:?\s*([A-E])\b/gi
    )) {
        if (!(match[1] in answers)) answers[match[1]] = match[2].toUpperCase();
    }

    return answers;
};

// ----------------------------------------------
// ESCOLHER E NORMALIZAR AS QUESTÕES
// ----------------------------------------------

const isUsable = (q) =>
    q.statement &&
    q.statement.length >= 12 &&
    (q.options || []).length >= 3 &&
    q.options.every((o) => String(o.option_text || "").trim().length > 0);

const sanitize = (question) => {
    let statement = String(question.statement || "").replace(/\s+/g, " ").trim();

    // Texto de alternativas que ficou colado ao enunciado
    // (OCR numa só linha): corta no primeiro "A." isolado.
    const optionCut = statement.search(/\s[A-E]\.\s/);
    if (optionCut > 20) statement = statement.slice(0, optionCut);

    // Início da questão seguinte colado ao enunciado.
    const nextCut = statement.search(/\s\d{1,3}\.\s*\|/);
    if (nextCut > 20) statement = statement.slice(0, nextCut);

    // Cabeçalho de prova usado como enunciado: a questão
    // verdadeira perdeu-se na extracção.
    if (/INSTRU[CÇ][ÕO]ES|N[ºO]\s*QUEST|DURA[CÇ][AÃ]O|ALTERNATIVAS POR QUEST/i.test(statement)) {
        question.statement = "";
        return question;
    }

    // Cabeçalho de leitura colado ao enunciado.
    const readAt = statement.search(/Read a text/i);
    if (readAt > 0) statement = statement.slice(readAt);

    question.statement = statement
        .replace(/^\s*\|\s*/, "")
        .replace(/\s*\|\s*$/, "")
        .trim();

    for (const option of question.options || []) {
        let text = String(option.option_text || "").replace(/\s+/g, " ").trim();

        const cut = text.search(/\s\d{1,3}\.\s*\|?\s*[A-ZÁÉÍÓÚÂÊÔÃÕÀÇ]/);
        if (cut > 5) text = text.slice(0, cut);

        option.option_text = text.replace(/\s*\|\s*$/, "").trim();
    }

    // Grelha de respostas colada à última alternativa
    // ("E. Gregos e Fenícios D"): remove a letra solta final.
    const last = (question.options || [])[question.options.length - 1];
    if (last && question.options.length >= 3) {
        last.option_text = String(last.option_text)
            .replace(/\s+[A-E]\s*$/, "")
            .trim();
    }

    return question;
};

const prepareQuestions = (questions, stated) => {
    const usable = questions
        .map(sanitize)
        .filter(isUsable);

    // Números em falta -> sequência a partir de 1.
    let next = 1;
    for (const question of usable) {
        if (!Number.isInteger(question.question_number) || question.question_number < 1) {
            question.question_number = next;
        }
        next = Math.max(next, question.question_number) + 1;
    }

    // Ordena e remove números repetidos (fica a primeira).
    const seen = new Set();
    const unique = usable
        .sort((a, b) => a.question_number - b.question_number || a._order - b._order)
        .filter((q) => {
            if (seen.has(q.question_number)) return false;
            seen.add(q.question_number);
            return true;
        });

    // Se o caderno declara 40 e só temos 5 blocos, a
    // extracção falhou: não vale a pena publicar lixo.
    if (stated && unique.length < Math.min(10, stated * 0.5)) {
        return { questions: [], reason: `só ${unique.length} de ${stated} questões` };
    }

    return { questions: unique, reason: null };
};

const statedCount = (text) => {
    const m = String(text || "").match(
        /(?:n[ºo]\s*(?:de\s*)?quest[õo]es|quest[õo]es)\s*:?\s*(\d{1,3})/i
    );
    return m ? Number(m[1]) : null;
};

// Respostas para questões cuja numeração se perdeu:
// alinha a lista ordenada de respostas com as questões.
const alignByPosition = (questions, answers) => {
    const numbers = Object.keys(answers).map(Number).sort((a, b) => a - b);
    if (!numbers.length) return answers;

    const missing = questions.filter((q) => !answers[String(q.question_number)]).length;
    if (!missing) return answers;

    if (numbers.length === questions.length) {
        const sorted = [...questions].sort((a, b) => a.question_number - b.question_number);
        const mapped = {};
        sorted.forEach((question, index) => {
            mapped[question.question_number] = answers[String(numbers[index])];
        });
        return mapped;
    }

    return answers;
};

// ----------------------------------------------
// EXECUÇÃO
// ----------------------------------------------

const run = async () => {
    const where = { status: "published" };
    if (ONLY) where.id = ONLY;
    if (YEAR) where.year = YEAR;

    const exams = await Exam.findAll({ where, order: [["id", "ASC"]] });

    const empty = [];

    for (const exam of exams) {
        const count = await ExamQuestion.count({ where: { exam_id: exam.id } });
        if (count === 0) empty.push(exam);
    }

    const targets = LIMIT ? empty.slice(0, LIMIT) : empty;

    console.log(
        `${APPLY ? "GRAVAR" : "SIMULAÇÃO"}: ${targets.length} exames publicados sem questões` +
        (YEAR ? ` (ano ${YEAR})` : "")
    );

    const report = {
        mode: APPLY ? "apply" : "dry",
        exams: targets.length,
        published: [],
        skipped: [],
        failed: [],
        details: []
    };

    const subjects = new Map(
        (await Subject.findAll()).map((s) => [s.id, s.name])
    );
    const universities = new Map(
        (await University.findAll()).map((u) => [u.id, u.short_name || u.name])
    );

    for (const exam of targets) {
        const subjectName = subjects.get(exam.subject_id) || "";
        const entry = {
            id: exam.id,
            title: exam.title,
            subject: subjectName,
            year: exam.year
        };

        try {
            const documents = await ExamDocument.findAll({
                where: { exam_id: exam.id },
                order: [["id", "ASC"]]
            });

            const university = universities.get(exam.university_id) || "";
            const attachedNames = new Set(
                documents.map((d) => d.original_name).filter(Boolean)
            );

            const hasExam = documents.some((d) => d.document_type === "exam");
            const hasKey = documents.some((d) => d.document_type === "answer_key");

            const keyNames = documents
                .filter((d) => d.document_type === "answer_key")
                .map((d) => d.original_name || "")
                .join(" ");

            const examNames = documents
                .filter((d) => d.document_type === "exam")
                .map((d) => d.original_name || "")
                .join(" ");

            // "Resolução" que é só a capa de uma biblioteca digital:
            // não serve de gabarito nem de enunciado.
            const badKey = /eduskills/i.test(keyNames);
            const variantHint = variantOf(keyNames) || variantOf(examNames);

            const isSimulado = /^Simulado\b/i.test(exam.title);

            // Completar com os PDFs da pasta de origem que não
            // ficaram anexados na carga inicial (gabaritos e,
            // quando falta, o enunciado). Simulados têm gabarito
            // próprio e não usam provas oficiais.
            // Anexar sempre um gabarito da pasta nova (mesmo que
            // já exista um): as correcções comentadas completam
            // respostas que a resolução antiga não tinha.
            if (!isSimulado) {
                const key = findSourceDoc({
                    exam,
                    subjectName,
                    university,
                    wantKey: true,
                    attachedNames,
                    variantHint,
                    allowLoose: !hasKey || badKey
                });

                if (key) {
                    const added = await attachSourceDoc(exam, key, "answer_key", documents);
                    if (added) {
                        attachedNames.add(path.basename(key.file));
                        entry.added_key = path.basename(key.file);
                        console.log(`     + gabarito: ${path.basename(key.file)}`);
                    }
                }
            }

            if (!hasExam && !isSimulado) {
                const enunciado = findSourceDoc({
                    exam,
                    subjectName,
                    university,
                    wantKey: false,
                    attachedNames,
                    variantHint,
                    allowLoose: true
                });

                if (enunciado) {
                    const added = await attachSourceDoc(exam, enunciado, "exam", documents);
                    if (added) {
                        attachedNames.add(path.basename(enunciado.file));
                        entry.added_exam = path.basename(enunciado.file);
                        console.log(`     + enunciado: ${path.basename(enunciado.file)}`);
                    }
                }
            }

            if (!documents.length) {
                entry.reason = "sem documentos";
                report.skipped.push(entry);
                continue;
            }

            // Sem gabarito/resolução não há como publicar com
            // respostas correctas — e o OCR é caro. Estes ficam
            // como catálogo, tal como estão.
            if (!documents.some((d) => d.document_type === "answer_key")) {
                entry.reason = "sem gabarito/resolução disponível";
                report.skipped.push(entry);
                continue;
            }

            // Ler todos os documentos; OCR quando o texto é
            // uma digitalização sem camada utilizável.
            const sources = [];

            for (const document of documents) {
                const file = resolvePath(document);
                if (!fs.existsSync(file)) continue;

                let { text, pages, error } = await readText(file);

                // Digitalizações com OCR antigo costumam ter texto
                // suficiente para não parecer "vazias", mas sem
                // questões legíveis. Nesses casos vale a pena repetir
                // o OCR a partir da imagem da página.
                const usableCount = (list) =>
                    list.filter(
                        (question) =>
                            (question.statement || "").trim().length >= 12 &&
                            (question.options || []).length >= 3 &&
                            question.options.every((option) =>
                                (option.option_text || "").trim()
                            )
                    ).length;

                const quickCount = (value) =>
                    !value
                        ? 0
                        : Math.max(
                            usableCount(
                                PdfExtractionService.extractQuestions(value)
                            ),
                            usableCount(extractBlockQuestions(value))
                        );

                const quick = quickCount(text);

                const stated = statedCount(text);
                const expected = stated || 30;

                const needsOcr =
                    !error &&
                    (
                        !text ||
                        text.trim().length < 300 ||
                        (
                            document.document_type === "exam" &&
                            text.length < 40000 &&
                            quick < expected * 0.8
                        )
                    );

                if (needsOcr) {
                    const ocrFile = ocrPdf(file);
                    if (ocrFile) {
                        const ocrText = await readText(ocrFile);
                        const ocrQuestions = quickCount(ocrText.text);

                        if (
                            ocrQuestions > quick ||
                            (ocrText.text || "").length > (text || "").length
                        ) {
                            text = ocrText.text;
                            pages = ocrText.pages;
                            entry.ocr = true;
                        }
                    }
                }

                if (!text || text.trim().length < 40) continue;

                sources.push({
                    document,
                    text,
                    pages,
                    type: document.document_type
                });
            }

            if (!sources.length) {
                entry.reason = "PDF sem texto legível (mesmo após OCR)";
                report.skipped.push(entry);
                continue;
            }

            // Melhor fonte de questões: primeiro os
            // enunciados; só se estes não derem questões
            // suficientes é que se usa a secção do ano/variante
            // dentro de uma brochura compilada.
            const examSources = sources.filter((s) => s.type === "exam");
            const sectionSources = [];
            const variantTitle = variantOf(exam.title) || variantHint;

            for (const source of sources) {
                if (source.type === "exam") continue;
                if (source.text.length < 100000) continue;

                try {
                    const lines = source.text
                        .split("\n")
                        .map((line) => line.trim().normalize("NFC"))
                        .filter(Boolean);

                    const yearSections = detectSections(lines, null).filter(
                        (section) => section.year === Number(exam.year)
                    );

                    const sections = variantTitle
                        ? yearSections.filter(
                            (section) =>
                                !section.variant ||
                                section.variant === variantTitle
                        )
                        : yearSections;

                    // Sem variante identificada só se usa a secção
                    // quando é a única daquele ano (evita escolher
                    // a variante errada dentro da brochura).
                    if (!variantTitle && sections.length !== 1) continue;
                    if (!sections.length) continue;

                    for (const section of sections) {
                        sectionSources.push({
                            document: source.document,
                            type: "section",
                            text: lines
                                .slice(section.lineIndex, section.endIndex)
                                .join("\n"),
                            pages: source.pages,
                            section
                        });
                    }
                } catch {
                    // brochura ilegível
                }
            }

            const ordered = examSources.length
                ? [...examSources, ...sectionSources]
                : sectionSources.length
                    ? sectionSources
                    : sources.filter((s) => s.type !== "exam");

            let best = null;

            for (const source of ordered) {
                const stated = statedCount(source.text);

                const parsed = PdfExtractionService.extractQuestions(source.text);
                const blocks = extractBlockQuestions(source.text);

                for (const [method, raw] of [["parser", parsed], ["blocks", blocks]]) {
                    const prepared = prepareQuestions(
                        raw.map((q) => ({
                            ...q,
                            options: (q.options || []).map((o) => ({ ...o }))
                        })),
                        stated
                    );

                    if (!prepared.questions.length) continue;

                    if (!best || prepared.questions.length > best.questions.length) {
                        best = {
                            ...prepared,
                            method,
                            source,
                            stated
                        };
                    }
                }

                // Um enunciado com questões suficientes não é
                // substituído por um caderno de resolução.
                if (
                    best &&
                    source.type === "exam" &&
                    best.questions.length >= 15 &&
                    best.questions.length >= (stated ? stated * 0.7 : 0)
                ) {
                    break;
                }
            }

            if (!best || best.questions.length < 10) {
                entry.reason = best
                    ? `só ${best.questions.length} questões utilizáveis`
                    : "nenhuma questão identificada";
                report.skipped.push(entry);
                continue;
            }

            // Respostas: de todos os documentos (o gabarito
            // pode estar no enunciado ou num ficheiro à parte).
            let answers = {};

            for (const source of sources) {
                // Brochuras compiladas misturam anos: as respostas
                // só entram pela secção alinhada, nunca pelo texto
                // inteiro (senão a resposta da 1.ª secção ia para
                // todas as questões).
                if (source.text.length > 100000) continue;

                addAnswers(answers, collectAnswers(source.text));
            }

            // Brochuras compiladas (UEM Biologia 2013-2025):
            // alinhamento por secção/ano/variante.
            for (const source of sources) {
                if (source.text.length < 100000) continue;

                try {
                    const lines = source.text
                        .split("\n")
                        .map((line) => line.trim().normalize("NFC"))
                        .filter(Boolean);

                    const sections = detectSections(lines, null);

                    const variant =
                        (exam.title.match(/\b(I{1,3}|IV)\b/) || [])[1] || null;

                    const candidates = sections.filter(
                        (section) =>
                            section.year === Number(exam.year) &&
                            (!variant || !section.variant || section.variant === variant)
                    );

                    let bestSection = null;

                    for (const section of candidates) {
                        const outcome = applySectionToQuestions(
                            lines,
                            section,
                            best.questions
                        );

                        if (!bestSection || outcome.applied > bestSection.applied) {
                            bestSection = { ...outcome, section };
                        }
                    }

                    if (bestSection && bestSection.applied > 0) {
                        // Mapear a resposta da brochura para o
                        // número da questão do exame (a brochura
                        // pode ter outra numeração).
                        for (const question of best.questions) {
                            const brochureNumber =
                                bestSection.alignMap.get(question.question_number) ??
                                question.question_number;

                            const letter =
                                bestSection.answers[String(brochureNumber)];

                            if (letter) {
                                answers[String(question.question_number)] = letter;
                            }
                        }

                        entry.brochure_applied = bestSection.applied;
                    }
                } catch {
                    // brochura ilegível para este exame
                }
            }

            if (Object.keys(answers).length === 0) {
                entry.reason = "sem gabarito legível nos PDFs";
                entry.questions_found = best.questions.length;
                report.skipped.push(entry);
                continue;
            }

            answers = alignByPosition(best.questions, answers);

            // Só entram questões com uma resposta que exista
            // entre as alternativas.
            const accepted = [];

            for (const question of best.questions) {
                const letter = String(
                    answers[String(question.question_number)] || ""
                ).toUpperCase();

                if (!letter) continue;

                const correct = question.options.find(
                    (option) => option.option_letter === letter
                );

                if (!correct) continue;

                for (const option of question.options) {
                    option.is_correct = option === correct;
                }

                accepted.push(question);
            }

            // Alternativas destruídas pelo OCR ("B. C.", "D. )") não
            // servem para o aluno responder: essa questão fica de
            // fora, mas o resto do exame aproveita-se.
            const isBroken = (question) =>
                question.options.some((option) => {
                    const text = String(option.option_text || "").trim();

                    return (
                        !text ||
                        /^[.,;:()\[\]{}|/\\-]+$/.test(text) ||
                        /^[A-Ea-e]\.?$/.test(text)
                    );
                });

            const brokenCount = accepted.filter(isBroken).length;

            if (brokenCount) {
                for (let i = accepted.length - 1; i >= 0; i--) {
                    if (isBroken(accepted[i])) accepted.splice(i, 1);
                }
                entry.dropped_broken = brokenCount;
            }

            const coverage = accepted.length / best.questions.length;

            // Qualidade mínima: a maioria das questões extraídas
            // tem de ter gabarito. Abaixo disto o parser falhou
            // (ex.: blocos falsos em fórmulas de Física) e não se
            // publica.
            const minimumCoverage = best.method === "blocks" ? 0.75 : 0.55;

            if (accepted.length < 15 || coverage < minimumCoverage) {
                entry.reason =
                    `só ${accepted.length} questões com gabarito ` +
                    `(${Math.round(coverage * 100)}% de ${best.questions.length})`;
                entry.questions_found = best.questions.length;
                entry.answers_found = Object.keys(answers).length;
                report.skipped.push(entry);
                continue;
            }

            entry.questions = accepted.length;
            entry.found = best.questions.length;
            entry.answers = Object.keys(answers).length;
            entry.source = best.source.document.original_name;
            entry.method = best.method;
            entry.samples = accepted.slice(0, 2).map((q) => ({
                n: q.question_number,
                statement: q.statement.slice(0, 220),
                options: q.options.map((o) =>
                    `${o.option_letter}. ${String(o.option_text).slice(0, 80)}`
                ),
                correct: q.options.find((o) => o.is_correct)?.option_letter
            }));

            if (!APPLY) {
                entry.reason = "pronto (dry-run)";
                report.published.push(entry);
                report.details.push(entry);
                console.log(
                    `DRY  #${exam.id} ${subjectName} ${exam.year}: ` +
                    `${accepted.length}/${best.questions.length} questões ` +
                    `(${best.method}, ${Math.round(coverage * 100)}% gabarito)`
                );
                continue;
            }

            const topic = await Topic.findOrCreate({
                where: {
                    subject_id: exam.subject_id,
                    slug: `auto-${exam.id}-${exam.year}`
                },
                defaults: {
                    subject_id: exam.subject_id,
                    name: `${subjectName} ${exam.year}`,
                    slug: `auto-${exam.id}-${exam.year}`,
                    status: true
                }
            }).then(([row]) => row);

            const transaction = await sequelize.transaction();

            try {
                for (const question of accepted) {
                    const official = await Question.create(
                        {
                            topic_id: topic.id,
                            statement: question.statement,
                            type: "multiple_choice",
                            difficulty: "medium",
                            marks: 1,
                            status: true
                        },
                        { transaction }
                    );

                    await QuestionOption.bulkCreate(
                        question.options.map((option) => ({
                            question_id: official.id,
                            option_letter: option.option_letter,
                            option_text: option.text ?? option.option_text,
                            is_correct: option.is_correct === true
                        })),
                        { transaction }
                    );

                    await ExamQuestion.create(
                        {
                            exam_id: exam.id,
                            question_id: official.id,
                            question_number: question.question_number,
                            marks: 1
                        },
                        { transaction }
                    );
                }

                await exam.update(
                    {
                        total_questions: accepted.length,
                        total_marks: accepted.length,
                        catalog_only: false,
                        status: "published"
                    },
                    { transaction }
                );

                await transaction.commit();

                report.published.push(entry);

                console.log(
                    `OK   #${exam.id} ${subjectName} ${exam.year}: ` +
                    `${accepted.length} questões (${Math.round(coverage * 100)}% gabarito)`
                );
            } catch (error) {
                await transaction.rollback();
                throw error;
            }

        } catch (error) {
            entry.reason = error.message;
            report.failed.push(entry);
            console.error(`ERRO #${exam.id}: ${error.message}`);
        }
    }

    fs.writeFileSync(REPORT, JSON.stringify(report, null, 1));

    console.log(
        `\npublicados: ${report.published.length} | ignorados: ${report.skipped.length} | ` +
        `falhas: ${report.failed.length}`
    );
    console.log(`relatório: ${REPORT}`);

    await sequelize.close();
    process.exit(0);
};

run().catch(async (error) => {
    console.error("ERRO FATAL:", error);
    await sequelize.close();
    process.exit(1);
});
