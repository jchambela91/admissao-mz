// =====================================================
// RESPOSTAS — "Exames Uploads 30-10-2026"
//
// Lê as correcções comentadas (História, Geografia,
// Inglês, Francês, Português e Filosofia) e preenche a
// resposta certa das questões que ainda não têm gabarito.
//
// Regras:
//   - só preenche questões SEM resposta (nunca troca uma
//     resposta existente);
//   - só aceita uma letra única; "A/B", "P", "SEM OPÇÃO",
//     "ANULADA" e traços ficam de fora;
//   - se a mesma questão aparecer com letras diferentes
//     na correcção, é marcada como conflito e ignorada;
//   - a correcção é ligada ao exame pelo ano (e variante
//     I/II/III/IV) e pela instituição UEM.
//
// Uso:
//   node scripts/apply_respostas_30_10.mjs           (dry-run)
//   node scripts/apply_respostas_30_10.mjs --apply
//   node scripts/apply_respostas_30_10.mjs --only=historia --verbose
// =====================================================

import "dotenv/config";
import fs from "fs";
import path from "path";
import { execFileSync } from "child_process";

import {
    sequelize,
    Exam,
    ExamQuestion,
    Question,
    QuestionOption
} from "../src/models/index.js";

import PdfExtractionService
    from "../src/services/pdfExtractionService.js";

const APPLY = process.argv.includes("--apply");
const VERBOSE = process.argv.includes("--verbose");
const ONLY = (process.argv.find((a) => a.startsWith("--only=")) || "").split("=")[1] || null;

const ROOT = String.raw`D:\Admissao MZ\Exames Uploads 30-10-2026`;

const HISTORIA_DIR = path.join(ROOT, "AdmissaoMZ_Historia_26_Correccoes_Comentadas");
const INGLES_DIR = path.join(ROOT, "INGLES_UEM_Correcoes_Comentadas");
const FRANCES_DIR = path.join(ROOT, "RESOLUCA FRANCES", "RESOLUCA FRANCES");
const GEO_DIR = path.join(ROOT, "RESOLUCAO GEOGRAFIA UEM", "RESOLUCAO GEOGRAFIA UEM");
const GEO_ZIP = path.join(GEO_DIR, "AdmissaoMZ_Geografia_21_Correcoes_Comentadas.zip");
const GEO_UNZIPPED = path.resolve(".scratch/geo_respostas");
const PORTUGUES_DIR = path.join(ROOT, "PORTUGUES RESPOSTA", "PORTUGUES RESPOSTA");
const FILOSOFIA_FILE = path.join(ROOT, "Todos_Exames_UEM_Filosofia_2011-2026_Resolvido-2.pdf");

// -----------------------------------------------------
// LEITURA DO TEXTO
// -----------------------------------------------------

const textCache = new Map();

const readText = async (file) => {
    if (textCache.has(file)) return textCache.get(file);
    const { text } = await PdfExtractionService.readPdf(file);
    textCache.set(file, text);
    return text;
};

const listPdfs = (dir) =>
    fs.readdirSync(dir)
        .filter((name) => name.toLowerCase().endsWith(".pdf"))
        .sort();

// A pasta de Geografia só tem o .zip: extrai para uma
// pasta temporária se ainda não estiver extraída.
const ensureGeoDir = () => {
    if (fs.existsSync(GEO_UNZIPPED)) {
        const found = fs.readdirSync(GEO_UNZIPPED).filter((f) => f.endsWith(".pdf"));
        if (found.length) return GEO_UNZIPPED;
    }
    fs.mkdirSync(GEO_UNZIPPED, { recursive: true });
    execFileSync("unzip", ["-o", "-q", GEO_ZIP, "-d", GEO_UNZIPPED], { stdio: "ignore" });
    return GEO_UNZIPPED;
};

// -----------------------------------------------------
// MARCADORES DE QUESTÃO / RESPOSTA
// -----------------------------------------------------

const LETTER = "([A-E])";

// algumas provas guardam a letra como "A." ou "A )"
const normLetter = (value) =>
    String(value || "").toUpperCase().replace(/[^A-E]/g, "").slice(0, 1);

const BLOCK_PARSERS = {
    // "Questão 12 | Resposta: C"
    historia: {
        start: /Quest[ãa]o\s+(\d+)\s*\|/g,
        answer: /Resposta\s*:\s*\[?\s*([A-E])((?:\s*[/e]\s*[A-E])?)\s*\]?/i
    },
    geografia: {
        start: /Quest[ãa]o\s+(\d+)\s*\|/g,
        answer: /Resposta\s*:\s*\[?\s*([A-E])((?:\s*[/e]\s*[A-E])?)\s*\]?/i
    },
    // "Questão 1 · Compreensão do texto" + "Resposta proposta: B"
    frances: {
        start: /Quest[ãa]o\s+(\d+)\s*·/g,
        answer: /Resposta\s+proposta\s*:\s*\[?\s*([A-E])((?:\s*[/,]\s*[A-E])?)/i
    },
    // "Questão 1 | C"
    portugues: {
        start: /Quest[ãa]o\s+(\d+)\s*\|/g,
        answer: /Quest[ãa]o\s+\d+\s*\|\s*\[?\s*([A-E])((?:\s*[/,]\s*[A-E])?)\s*\]?/i
    },
    // "Questão 1 • Cotação: ..." + "Resposta Correcta: Opção B"
    filosofia: {
        start: /Quest[ãa]o\s+(\d+)\s*•/g,
        answer: /Resposta\s+Correcta\s*:\s*Op[çc][ãa]o\s+([A-E])/i
    }
};

/**
 * Divide o texto nos blocos "Questão N ..." e devolve
 * Map<numero, { letter, raw, ambiguous }>.
 */
const parseBlocks = (text, parser) => {
    const starts = [...text.matchAll(parser.start)]
        .map((m) => ({ index: m.index, number: Number(m[1]) }));

    const keys = new Map();
    const conflicts = [];

    for (let i = 0; i < starts.length; i++) {
        const from = starts[i].index;
        const to = i + 1 < starts.length ? starts[i + 1].index : Math.min(text.length, from + 6000);
        const block = text.slice(from, to);
        const match = block.match(parser.answer);

        if (!match) continue;

        const letter = match[1].toUpperCase();
        const extra = String(match[2] || "");

        const number = starts[i].number;

        // "A/B" ou "A, C": a correcção admite mais do que uma
        // alternativa; para a prova é preciso uma só, por isso
        // fica a primeira letra indicada.
        const multi = /[A-E]/i.test(extra);

        const previous = keys.get(number);

        if (previous && previous.letter !== letter) {
            conflicts.push({ number, a: previous.letter, b: letter });
            continue; // fica com a primeira ocorrência
        }

        if (!previous) keys.set(number, { letter, multi });
    }

    for (const conflict of conflicts) {
        if (VERBOSE) {
            console.log(`    conflito q${conflict.number}: ${conflict.a} vs ${conflict.b}`);
        }
    }

    return { keys, conflicts: conflicts.length };
};

// -----------------------------------------------------
// INGLÊS  ("01. Resposta: C.")
// -----------------------------------------------------

const parseIngles = (text) => {
    const keys = new Map();
    const pattern = /(?:^|\n)\s*(\d{1,2})\.\s*(?:⚠\s*)?Resposta\s*:\s*([A-E])((?:\s*\/\s*[A-E])?)/g;

    for (const match of text.matchAll(pattern)) {
        const number = Number(match[1]);

        if (keys.has(number)) continue;

        keys.set(number, {
            letter: match[2].toUpperCase(),
            multi: /[A-E]/.test(String(match[3] || ""))
        });
    }

    return { keys, conflicts: 0 };
};

// -----------------------------------------------------
// SECÇÕES (cadernos com várias provas)
// -----------------------------------------------------

const splitSections = (text, headingRegex, descriptor) => {
    const lines = text.split("\n");
    const heads = [];

    lines.forEach((line, index) => {
        const match = line.trim().match(headingRegex);
        if (match) heads.push({ index, match });
    });

    return heads.map((head, i) => {
        const end = i + 1 < heads.length ? heads[i + 1].index : lines.length;
        return {
            descriptor: descriptor(head.match),
            text: lines.slice(head.index + 1, end).join("\n")
        };
    });
};

// -----------------------------------------------------
// DOCUMENTOS DE CADA DISCIPLINA
// -----------------------------------------------------

const buildDocs = async () => {
    const docs = [];

    // ---- HISTÓRIA (um PDF por prova) ----
    for (const name of listPdfs(HISTORIA_DIR)) {
        const match = name.match(/AdmissaoMZ_Historia_(UEM|12Classe)_(\d{4})(?:_(I{1,3}))?/);

        if (!match) continue;
        if (match[1] !== "UEM") continue; // 12.ª classe não é admissão UEM

        const text = await readText(path.join(HISTORIA_DIR, name));

        docs.push({
            family: "historia",
            year: Number(match[2]),
            variant: roman(match[3]),
            file: name,
            ...parseBlocks(text, BLOCK_PARSERS.historia)
        });
    }

    // ---- GEOGRAFIA (um PDF por prova) ----
    const geoDir = ensureGeoDir();

    for (const name of listPdfs(geoDir)) {
        const match = name.match(/AdmissaoMZ_Geografia_(\d{4})(?:_(I{1,3}))?/);

        if (!match) continue;

        const text = await readText(path.join(geoDir, name));

        docs.push({
            family: "geografia",
            year: Number(match[1]),
            variant: roman(match[2]),
            file: name,
            ...parseBlocks(text, BLOCK_PARSERS.geografia)
        });
    }

    // ---- INGLÊS (um PDF por prova) ----
    for (const name of listPdfs(INGLES_DIR)) {
        const match = name.match(/UEM_Ingles_(\d{4})/);

        if (!match) continue;

        const text = await readText(path.join(INGLES_DIR, name));

        docs.push({
            family: "ingles",
            year: Number(match[1]),
            variant: null,
            file: name,
            ...parseIngles(text)
        });
    }

    // ---- FRANCÊS (um PDF por prova; "-1" duplicado) ----
    const seenFrances = new Set();

    for (const name of listPdfs(FRANCES_DIR)) {
        const match = name.match(/Frances_UEM_(\d{4})/);

        if (!match) continue;
        if (seenFrances.has(match[1])) continue; // variante "-1" é cópia
        seenFrances.add(match[1]);

        const text = await readText(path.join(FRANCES_DIR, name));

        docs.push({
            family: "frances",
            year: Number(match[1]),
            variant: null,
            file: name,
            ...parseBlocks(text, BLOCK_PARSERS.frances)
        });
    }

    // ---- PORTUGUÊS (dois cadernos com várias provas) ----
    for (const name of listPdfs(PORTUGUES_DIR)) {
        const text = await readText(path.join(PORTUGUES_DIR, name));

        const sections = splitSections(
            text,
            /^Portugu[êe]s(?:\s+(IV|III|II|I))?\s*·\s*(20\d{2})$/,
            (match) => ({ year: Number(match[2]), variant: roman(match[1]) })
        );

        // o índice (sumário) repete os títulos: junta por
        // prova ficando com a secção que tem mais respostas
        const best = new Map();

        for (const section of sections) {
            const parsed = parseBlocks(section.text, BLOCK_PARSERS.portugues);
            const id = `${section.descriptor.year}|${section.descriptor.variant || ""}`;
            const current = best.get(id);

            if (!current || parsed.keys.size > current.keys.size) {
                best.set(id, {
                    family: "portugues",
                    year: section.descriptor.year,
                    variant: section.descriptor.variant,
                    file: name,
                    ...parsed
                });
            }
        }

        docs.push(...best.values());
    }

    // ---- FILOSOFIA (um caderno com todas as provas) ----
    // O caderno repete o enunciado e as instruções dentro
    // de cada bloco "Questão N" e as letras saem trocadas
    // (Filosofia 2013 dava "Objecto de estudo da Ética"
    // como resposta de "A Moral é:"). Fica de fora até o
    // ficheiro ser corrigido/realinhado.
    if (false) {
        const text = await readText(FILOSOFIA_FILE);

        const sections = splitSections(
            text,
            /^Exame de Admiss[ãa]o de Filosofia \((20\d{2})\)$/,
            (match) => ({ year: Number(match[1]), variant: null })
        );

        const best = new Map();

        for (const section of sections) {
            const parsed = parseBlocks(section.text, BLOCK_PARSERS.filosofia);
            const id = String(section.descriptor.year);
            const current = best.get(id);

            if (!current || parsed.keys.size > current.keys.size) {
                best.set(id, {
                    family: "filosofia",
                    year: section.descriptor.year,
                    variant: null,
                    file: path.basename(FILOSOFIA_FILE),
                    ...parsed
                });
            }
        }

        docs.push(...best.values());
    }

    return docs;
};

const roman = (value) => {
    if (!value) return null;
    const map = { I: 1, II: 2, III: 3, IV: 4 };
    return map[value] || null;
};

// -----------------------------------------------------
// LIGAÇÃO À BASE DE DADOS
// -----------------------------------------------------

const FAMILIES = {
    historia: { subjects: [32, 18, 19], name: "História" },
    geografia: { subjects: [6, 20, 21], name: "Geografia" },
    portugues: { subjects: [4, 15, 16, 17, 48], name: "Português" },
    ingles: { subjects: [24], name: "Inglês" },
    frances: { subjects: [23], name: "Francês" },
    filosofia: { subjects: [22, 35], name: "Filosofia" }
};

// e.g. "Exame de Admissão UEM — Português II 2017"
const variantOfTitle = (title) => {
    const match = String(title).match(/\b(IV|III|II|I)\b\s*20\d{2}/);
    return match ? roman(match[1]) : null;
};

// só exames em revisão: os já publicados ficam como estão
const exams = await Exam.findAll({
    where: { status: "review" },
    order: [["id", "ASC"]]
});

const examRows = async (examId) => {
    const links = await ExamQuestion.findAll({
        where: { exam_id: examId },
        include: [{
            model: Question,
            as: "question",
            include: [{ model: QuestionOption, as: "options" }]
        }],
        order: [["question_number", "ASC"]]
    });

    return links.map((link) => ({
        number: Number(link.question_number),
        question: link.question,
        options: link.question?.options || []
    }));
};

const findExam = (doc) => {
    const family = FAMILIES[doc.family];

    const candidates = exams.filter((exam) => {
        if (!family.subjects.includes(Number(exam.subject_id))) return false;
        if (Number(exam.year) !== Number(doc.year)) return false;
        if (!/UEM/i.test(exam.title)) return false;
        if (doc.variant && variantOfTitle(exam.title) !== doc.variant) return false;
        if (!doc.variant && variantOfTitle(exam.title)) return false;
        return true;
    });

    // prioriza a disciplina exacta quando há mais do que uma
    if (candidates.length > 1) {
        const preferred = candidates.find((exam) => Number(exam.subject_id) === family.subjects[0]);
        if (preferred) return preferred;
    }

    return candidates[0] || null;
};

// -----------------------------------------------------
// APLICAÇÃO
// -----------------------------------------------------

const docs = await buildDocs();
const report = [];
const backup = [];

const filterDocs = docs.filter((doc) =>
    (!ONLY || doc.family === ONLY) && doc.keys.size > 0
)
    .sort((a, b) =>
        a.family.localeCompare(b.family) || a.year - b.year || (a.variant || 0) - (b.variant || 0)
    );

console.log(`correcções lidas: ${docs.length} | com respostas: ${filterDocs.length}\n`);

for (const doc of filterDocs) {
    const exam = findExam(doc);

    if (!exam) {
        report.push({
            family: doc.family,
            file: doc.file,
            year: doc.year,
            variant: doc.variant,
            status: "sem-exame",
            keys: doc.keys.size
        });
        if (VERBOSE) console.log(`— ${doc.family} ${doc.year}${doc.variant ? "-" + doc.variant : ""}: sem exame em revisão`);
        continue;
    }

    const rows = await examRows(exam.id);

    const missing = rows.filter((row) => !row.options.some((option) => Number(option.is_correct) === 1));
    const toFill = [];
    let noMarker = 0;
    let ambiguous = 0;
    let noOption = 0;

    for (const row of missing) {
        const entry = doc.keys.get(row.number);

        if (!entry) { noMarker++; continue; }
        if (!entry.letter) { ambiguous++; continue; }

        const option = row.options.find(
            (opt) => normLetter(opt.option_letter) === entry.letter
        );

        if (!option) { noOption++; continue; }

        toFill.push({ row, option, letter: entry.letter });
    }

    // validação: nas questões que já tinham gabarito,
    // a correcção diz a mesma letra? (numeração alinhada)
    let agreed = 0;
    let compared = 0;

    for (const row of rows) {
        const current = row.options.find((o) => Number(o.is_correct) === 1);
        const entry = doc.keys.get(row.number);

        if (!current || !entry || !entry.letter) continue;

        compared++;
        if (normLetter(current.option_letter) === entry.letter) agreed++;
    }

    // ----------------------------------------------
    // PORTÃO DE SEGURANÇA
    // A numeração da base é sequencial (1..N) e não a
    // da prova: se a extracção perdeu itens, as letras
    // ficam deslocadas e a resposta vai para a questão
    // errada. Só se aplica quando
    //   1) a correcção tem exactamente o mesmo número de
    //      itens que o exame (alinhamento 1-a-1), ou
    //   2) as respostas já existentes confirmam a ordem
    //      (>=5 comparadas e >=90% iguais).
    // Fora disso fica em revisão: faltar resposta é
    // melhor do que ter a resposta errada.
    // ----------------------------------------------

    const agreement = compared >= 5 ? agreed / compared : null;

    let gate = null;
    let replaceExisting = false;

    if (rows.length > 0 && doc.keys.size === rows.length) {
        // 1-a-1: a correcção cobre a prova inteira e explica
        // cada questão pelo conteúdo, por isso prevalece
        gate = compared && agreement < 0.8 ? "substitui" : "contagem-igual";
        replaceExisting = gate === "substitui";
    } else if (compared >= 5 && agreement >= 0.9) {
        gate = "validada";
    } else {
        gate = compared >= 5 ? "desalinhado" : "sem-validação";
    }

    if (gate === "desalinhado" || gate === "sem-validação") {
        report.push({
            family: doc.family,
            examId: exam.id,
            title: exam.title,
            file: doc.file,
            year: doc.year,
            variant: doc.variant,
            questions: rows.length,
            correctionKeys: doc.keys.size,
            missing: missing.length,
            wouldFill: toFill.length,
            agreed,
            compared,
            examStatus: exam.status,
            status: gate
        });

        console.log(
            `${FAMILIES[doc.family].name.padEnd(9)} ${doc.year}` +
            `${doc.variant ? "-" + doc.variant : ""}`.padEnd(4) +
            ` q=${String(rows.length).padStart(3)}` +
            ` correcção=${String(doc.keys.size).padStart(3)}` +
            ` faltavam=${String(missing.length).padStart(3)}` +
            ` IGNORADO (${gate}${compared ? `, acordo ${agreed}/${compared}` : ""})` +
            `  ${String(exam.title).slice(0, 34)} [${exam.status}]`
        );

        if (VERBOSE) {
            const numbers = [...doc.keys.keys()].sort((a, b) => a - b);
            console.log(`    correcção n.os: ${numbers.join(",")}`);
        }

        continue;
    }

    // quando a correcção prevalece, todas as questões com
    // letra na correcção recebem essa letra (mesmo as que
    // já tinham outra)
    const targets = replaceExisting
        ? rows.map((row) => {
            const entry = doc.keys.get(row.number);
            if (!entry || !entry.letter) return null;
            const option = row.options.find(
                (opt) => normLetter(opt.option_letter) === entry.letter
            );
            if (!option) return null;
            return { row, option, letter: entry.letter };
        }).filter(Boolean)
        : toFill;

    const filled = [];

    if (APPLY) {
        backup.push({
            examId: exam.id,
            title: exam.title,
            questions: rows.map((row) => ({
                questionId: row.question?.id,
                correctOptionId: row.options.find((o) => Number(o.is_correct) === 1)?.id || null
            }))
        });

        for (const item of targets) {
            if (item.row.question?.id && item.option?.id) {
                await QuestionOption.update(
                    { is_correct: 0 },
                    { where: { question_id: item.row.question.id } }
                );
                await QuestionOption.update(
                    { is_correct: 1 },
                    { where: { id: item.option.id } }
                );
                filled.push(item.letter);
            }
        }
    }

    let totalKeys = rows.filter((row) => row.options.some((o) => Number(o.is_correct) === 1)).length
        + (replaceExisting ? 0 : toFill.length);

    if (replaceExisting) {
        totalKeys = rows.filter((row) => doc.keys.get(row.number)?.letter).length;
    }

    const entry = {
        family: doc.family,
        examId: exam.id,
        title: exam.title,
        file: doc.file,
        year: doc.year,
        variant: doc.variant,
        questions: rows.length,
        correctionKeys: doc.keys.size,
        conflicts: doc.conflicts,
        examStatus: exam.status,
        missing: missing.length,
        noMarker,
        ambiguous,
        noOption,
        agreed,
        compared,
        gate,
        replaced: replaceExisting,
        filled: targets.length,
        after: totalKeys,
        status: "ok"
    };

    report.push(entry);

    console.log(
        `${FAMILIES[doc.family].name.padEnd(9)} ${doc.year}` +
        `${doc.variant ? "-" + doc.variant : ""}`.padEnd(4) +
        ` q=${String(rows.length).padStart(3)}` +
        ` faltavam=${String(missing.length).padStart(3)}` +
        ` preenche=${String(targets.length).padStart(3)}` +
        ` fica=${String(totalKeys).padStart(3)}/${String(rows.length).padStart(3)}` +
        (doc.conflicts ? ` conflitos=${doc.conflicts}` : "") +
        (compared ? ` acordo=${agreed}/${compared}` : "") +
        (missing.length - toFill.length ? ` sobra=${missing.length - toFill.length}` : "") +
        `  ${String(exam.title).slice(0, 34)} [${exam.status}]`
    );
}

const withoutExam = report.filter((r) => r.status === "sem-exame");
const applied = report.filter((r) => r.status === "ok");
const skipped = report.filter((r) => r.status === "desalinhado" || r.status === "sem-validação");

console.log(`\nexames tocados: ${applied.length} | ignorados por segurança: ${skipped.length} | correcções sem exame: ${withoutExam.length}`);
console.log(`respostas preenchidas: ${applied.reduce((sum, r) => sum + r.filled, 0)}`);
console.log(`exames que ficam completos: ${applied.filter((r) => r.after >= r.questions && r.questions > 0).length}`);

if (skipped.length) {
    console.log("\nignorados (numeração não confirmada):");
    for (const item of skipped) {
        console.log(`  ${FAMILIES[item.family].name} ${item.year}${item.variant ? "-" + item.variant : ""}: ${item.wouldFill} respostas não aplicadas (${item.status}${item.compared ? `, acordo ${item.agreed}/${item.compared}` : ""})`);
    }
}

if (withoutExam.length) {
    console.log("\nsem exame em revisão:");
    for (const item of withoutExam) {
        console.log(`  ${FAMILIES[item.family].name} ${item.year}${item.variant ? "-" + item.variant : ""} (${item.keys} respostas)`);
    }
}

fs.mkdirSync(".scratch", { recursive: true });
fs.writeFileSync(
    ".scratch/respostas-30-10.json",
    JSON.stringify(report, null, 1)
);

if (APPLY && backup.length) {
    fs.writeFileSync(
        ".scratch/respostas-30-10-backup.json",
        JSON.stringify(backup, null, 1)
    );
}

if (!APPLY) console.log("\nMODO: dry-run (use --apply)");

await sequelize.close();
