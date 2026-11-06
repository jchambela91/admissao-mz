// =====================================================
// GABARITOS EM FALTA — brochuras de Biologia/Química
// e exportações Passei (História 2021 I/II).
//
// Cada secção (ano) da brochura é lida, cada resposta é
// associada ao número da questão e VERIFICADA contra o
// enunciado que já existe na base de dados (semelhança
// de texto). Só é aplicada quando o enunciado coincide,
// para não repetir o caso da Física I 2025 (respostas
// desalinhadas).
//
// Uso:
//   node scripts/fill_missing_keys.mjs            (dry-run)
//   node scripts/fill_missing_keys.mjs --apply
//   node scripts/fill_missing_keys.mjs --only=450
// =====================================================

import "dotenv/config";
import fs from "fs";
import path from "path";

import {
    sequelize,
    Exam,
    ExamDocument,
    ExamQuestion,
    Question,
    QuestionOption,
    ExtractedQuestion,
    ExtractedQuestionOption
} from "../src/models/index.js";

import PdfExtractionService from "../src/services/pdfExtractionService.js";

const RESP = String.raw`D:\Admissao MZ\Exames\Respostas`;
const FOLDER = String.raw`D:\Admissao MZ\Exames\Exames UPLOAD CANDIDO 23.10.2026`;
const UPDIR = path.resolve("src/uploads/exams");

const APPLY = process.argv.includes("--apply");
const VERBOSE = process.argv.includes("--verbose");
const ONLY = Number((process.argv.find((a) => a.startsWith("--only=")) || "").split("=")[1]) || 0;

const BIO = path.join(RESP, "Brochura-de-exames-resolvidos_UEM_Biologia_2013-2025.pdf");
const QUI = path.join(RESP, "Brochura_QUIMICA_2025.pdf");

// -----------------------------------------------------
// texto
// -----------------------------------------------------

const cleanText = (v) => String(v || "").replace(/\s+/g, " ").trim();

const SUPERSCRIPTS = {
    "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4",
    "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9",
    "⁻": "-", "⁺": "+"
};

const normalize = (v) => String(v || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺]/g, (c) => SUPERSCRIPTS[c] || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");

const bigrams = (v) => {
    const out = new Set();
    const t = normalize(v);
    for (let i = 0; i < t.length - 1; i++) out.add(t.slice(i, i + 2));
    return out;
};

const dice = (a, b) => {
    const A = bigrams(a);
    const B = bigrams(b);
    if (!A.size || !B.size) return 0;
    let inter = 0;
    for (const g of A) if (B.has(g)) inter++;
    return (2 * inter) / (A.size + B.size);
};

// -----------------------------------------------------
// parsers
// -----------------------------------------------------

// Alternativas A–E: procura a cadeia sequencial A→E para
// não confundir com letras soltas no enunciado.
const optionChain = (region) => {
    const markers = [...region.matchAll(/(?:^|[\s(])([A-E])\.(?=\s*[A-ZÀ-ÖØ-Þa-z0-9(])/g)]
        .map((m) => ({
            letter: m[1],
            index: m.index + m[1].length - 1,
            end: m.index + m[0].length
        }));

    for (let i = 0; i < markers.length; i++) {
        if (markers[i].letter !== "A") continue;
        const chain = [markers[i]];
        for (const letter of ["B", "C", "D", "E"]) {
            const next = markers.find((m) => m.index > chain[chain.length - 1].index && m.letter === letter);
            if (!next) break;
            chain.push(next);
        }
        if (chain.length >= 3) return chain;
    }

    return markers.length >= 3 ? markers : [];
};

// Numa secção: cada "Resposta: X" pertence à questão aberta
// pelo último número visto (1., 2., ...); quando a brochura
// perde a numeração, os números continuam a contar em ordem.
const parseSectionAnswers = (content) => {
    const answersRaw = [...content.matchAll(/Resposta\s*:?\s*["“]?([A-E])["”]?(?![A-Za-zÀ-ÿ])/g)]
        .map((m) => ({ pos: m.index, letter: m[1].toUpperCase() }));

    // Só linhas "N." contam como início de questão (as
    // resoluções têm números soltos que não são questões).
    const collect = (regex) => [...content.matchAll(regex)]
        .map((m) => ({ pos: m.index, num: Number(m[1]) }))
        .filter((a) => a.num >= 1 && a.num <= 120)
        .sort((a, b) => a.pos - b.pos);

    let anchorsRaw = collect(/^(\d{1,3})\.(?=\s{0,3}[A-Za-z(\u00c0-\u00d6\u00d8-\u00de])/gm);

    // Algumas secções perdem o ponto ("1Aclassificação...").
    if (anchorsRaw.length < 5) {
        anchorsRaw = collect(/^(\d{1,3})(?=\s*[A-ZÀ-ÖØ-Þ])/gm);
    }

    const answers = new Map();
    let counter = 0;
    let anchorIndex = 0;
    let lastAnchor = null;

    for (const answer of answersRaw) {
        while (anchorIndex < anchorsRaw.length && anchorsRaw[anchorIndex].pos < answer.pos) {
            const anchor = anchorsRaw[anchorIndex++];
            if (anchor.num >= counter && anchor.num <= counter + 40) {
                counter = anchor.num;
                lastAnchor = anchor;
            }
        }

        if (counter < 1) continue;
        if (answers.has(counter)) { counter++; continue; }

        const start = lastAnchor && lastAnchor.num === counter ? lastAnchor.pos : answer.pos;
        const region = content.slice(start, answer.pos);
        const chain = optionChain(region);
        const statement = chain.length
            ? cleanText(region.slice(0, chain[0].index))
            : cleanText(region);
        let text = null;

        const marker = chain.find((m) => m.letter === answer.letter);
        if (marker) {
            const next = chain[chain.indexOf(marker) + 1];
            text = cleanText(region.slice(marker.end, next ? next.index : region.length)) || null;
        }

        answers.set(counter, { letter: answer.letter, text, statement });
        counter++;
    }

    return answers;
};

// Brochuras com "Resposta X" no fim da resolução.
const parseBrochureSections = (text, detectHeadings) => {
    const ordered = detectHeadings(text)
        .sort((a, b) => a.index - b.index);

    const sections = new Map();

    for (let i = 0; i < ordered.length; i++) {
        const { label, index } = ordered[i];
        const end = i + 1 < ordered.length ? ordered[i + 1].index : text.length;
        const answers = parseSectionAnswers(text.slice(index, end));
        if (answers.size) sections.set(label, answers);
    }

    return sections;
};

// Exportações Passei: "... A tua resposta: -- Correta: A ..."
const parsePasseiExport = (text) => {
    const answers = new Map();
    const lines = text.split("\n");
    let current = null;
    for (const raw of lines) {
        const line = raw.trim();
        const start = line.match(/^(\d{1,3})\.\s+\S/);
        if (start) current = Number(start[1]);
        const m = line.match(/Correta\s*:\s*([A-E])\b/i);
        if (m && current && !answers.has(current)) {
            answers.set(current, { letter: m[1].toUpperCase(), text: null });
        }
    }
    return answers;
};

// Enunciado no texto Passei export (até "Correta:")
const parsePasseiStatements = (text) => {
    const statements = new Map();
    let current = null;
    let buffer = [];
    const flush = () => {
        if (current) statements.set(current, cleanText(buffer.join(" ")));
        buffer = [];
    };
    for (const raw of text.split("\n")) {
        const line = raw.trim();
        const m = line.match(/^(\d{1,3})\.\s+(.*)$/);
        if (m && Number(m[1]) <= 120) {
            flush();
            current = Number(m[1]);
            buffer.push(m[2]);
            continue;
        }
        if (/^A tua resposta\s*:/i.test(line)) {
            buffer.push(line.replace(/A tua resposta.*$/i, ""));
            flush();
            current = null;
            continue;
        }
        if (current) {
            if (/^Pergunta sobre esta|^Ocultar|^Resolvida com o Plus/i.test(line)) continue;
            buffer.push(line);
        }
    }
    flush();
    return statements;
};

// -----------------------------------------------------
// escolha da alternativa
// -----------------------------------------------------

const chooseOption = (options, answer, log) => {
    if (!options?.length) return null;
    const letter = String(answer.letter || "").toUpperCase();

    if (answer.text && normalize(answer.text).length >= 3) {
        const scored = options
            .filter((o) => o.option_text)
            .map((o) => ({ option: o, score: dice(answer.text, o.option_text) }))
            .sort((a, b) => b.score - a.score);
        const best = scored[0];
        const second = scored[1];
        if (best && best.score >= 0.62 && best.score - (second?.score || 0) >= 0.08) {
            log.text++;
            if (String(best.option.option_letter).toUpperCase() !== letter) log.overrides++;
            return best.option;
        }
    }

    log.letter++;
    return options.find((o) => String(o.option_letter).toUpperCase() === letter) || null;
};

const setCorrect = async (options, target) => {
    let changed = 0;
    for (const option of options) {
        const value = target ? option.id === target.id : false;
        if (option.is_correct !== value) {
            option.is_correct = value;
            await option.save();
            changed++;
        }
    }
    return changed;
};

// -----------------------------------------------------
// fontes: exame -> secção
// -----------------------------------------------------

const SOURCES = [
    { file: BIO, kind: "brochure", subject: "Biologia" },
    { file: QUI, kind: "brochure", subject: "Química" },

    // História 2021 I/II — exportações Passei (só uma secção cada)
    {
        file: path.join(FOLDER, "HISTORIA/2021/34_Ensino_Superior_UEM_História_I_2021_I.pdf"),
        kind: "passei", exam: 278, label: "2021-I"
    },
    {
        file: path.join(FOLDER, "HISTORIA/2021/40_Ensino_Superior_UEM_História_II_2021_II.pdf"),
        kind: "passei", exam: 281, label: "2021-II"
    }
];

const HEADINGS = {
    // O texto desta brochura não tem espaços entre palavras.
    [BIO]: (text) => [...text.matchAll(
        /Resolu[çc][ãa]o\s*de\s*["“”]?Exerc[íi]cios\s*Adaptados["“”]?\s*do\s*Exame\s*de\s*Admiss[ãa]o\s*de\s*Biologia\s*(\d{4})(?:-(I{1,3}))?/gi
    )]
        .filter((m) => !/\.{4,}/.test(text.slice(m.index, m.index + 220)))
        .map((m) => ({
            index: m.index,
            label: m[1] + (m[2] ? `-${m[2].toUpperCase()}` : "")
        })),

    [QUI]: (text) => [...text.matchAll(
        /Exame\s+de\s+Quimica\s+([^\n]{0,14}?)(\d{4})/gi
    )]
        .filter((m) => !/\.{4,}/.test(text.slice(m.index, m.index + 160)))
        .map((m) => {
            const roman = (m[1].match(/\b(I{1,3})\b/) || [])[1];
            return {
                index: m.index,
                label: m[2] + (roman ? `-${roman.toUpperCase()}` : "")
            };
        })
};

// -----------------------------------------------------
// execução
// -----------------------------------------------------


const report = [];
const textCache = new Map();

const readText = async (file) => {
    if (!textCache.has(file)) textCache.set(file, await PdfExtractionService.readPdf(file));
    return textCache.get(file).text;
};

// Examina todos os exames da disciplina com questões, por ano/época.
const subjectExams = async (subjectName) => {
    const [rows] = await sequelize.query(
        `SELECT e.id, e.title, e.year, e.status
           FROM exams e JOIN subjects s ON s.id = e.subject_id           WHERE s.name = ? OR s.name LIKE ?
          ORDER BY e.year, e.id`,
        { replacements: [subjectName, `${subjectName}-%`] }
    );
    return rows;
};

const matchesLabel = (exam, label) => {
    const [year, roman] = label.split("-");
    if (String(exam.year) !== String(year)) return false;
    if (!roman) return true;
    const title = String(exam.title).toUpperCase();
    return new RegExp(`\\b${roman}\\b`).test(title)
        || new RegExp(`\\b${roman}\b`).test(String(exam.title).toUpperCase().replace(/—/g, " "));
};

for (const source of SOURCES) {
    const pairs = [];

    if (source.kind === "brochure") {
        const text = await readText(source.file);
        const parsed = parseBrochureSections(text, HEADINGS[source.file]);
        const exams = await subjectExams(source.subject);

        for (const [label, answers] of parsed) {
            // As brochuras são da UEM; ISCISA é outra prova.
            const candidates = exams.filter(
                (e) => matchesLabel(e, label) && !/ISCISA/i.test(e.title)
            );
            for (const exam of candidates) {
                pairs.push({ examId: exam.id, section: { label, answers } });
            }
        }
    } else {
        const text = await readText(source.file);
        const statements = parsePasseiStatements(text);
        const answers = parsePasseiExport(text);

        for (const [number, answer] of answers) {
            answer.statement = statements.get(number) || null;
        }

        pairs.push({ examId: source.exam, section: { label: source.label, answers } });
    }

    for (const pair of pairs) {
        const examId = pair.examId;
        const section = pair.section;
        if (ONLY && ONLY !== examId) continue;

        const exam = await Exam.findByPk(examId);
        if (!exam) continue;

        const legacy = await ExamQuestion.findAll({
            where: { exam_id: examId },
            include: [{
                model: Question,
                as: "question",
                include: [{ model: QuestionOption, as: "options" }]
            }],
            order: [["question_number", "ASC"]]
        });

        const extracted = await ExtractedQuestion.findAll({
            where: { exam_id: examId },
            include: [{ model: ExtractedQuestionOption, as: "options" }],
            order: [["question_number", "ASC"]]
        });

        // ------- verificação de alinhamento -------
        //
        // Quando o gabarito traz o enunciado de cada questão,
        // cada resposta é ligada à questão da BD pelo texto
        // (não pelo número). É isto que corrige os casos em que
        // o PDF salta/duplica uma questão e a numeração desliza.
        const dbStatements = legacy.map((l) => ({
            number: Number(l.question_number),
            statement: l.question?.statement || ""
        }));

        const withStatement = [...section.answers]
            .filter(([, a]) => a.statement && normalize(a.statement).length >= 12);

        const useText = withStatement.length >= Math.max(3, section.answers.size * 0.6);
        const mapping = new Map(); // número da BD -> resposta
        const checks = [];

        if (useText) {
            const best = new Map(); // número da BD -> {score, answer}

            for (const [, answer] of withStatement) {
                const scored = dbStatements
                    .map((d) => ({ ...d, score: dice(answer.statement, d.statement) }))
                    .sort((a, b) => b.score - a.score);

                const first = scored[0];
                const second = scored[1];

                if (!first || first.score < 0.72) {
                    checks.push({ score: first?.score ?? 0, dbStatement: first?.statement, sourceStatement: answer.statement });
                    continue;
                }

                if (second && first.score - second.score < 0.05) {
                    checks.push({ score: first.score, ambiguous: true, dbStatement: first.statement, sourceStatement: answer.statement });
                    continue;
                }

                const previous = best.get(first.number);
                if (previous && previous.score >= first.score) continue;

                best.set(first.number, { score: first.score, answer });
                checks.push({ number: first.number, score: first.score });
            }

            for (const [number, item] of best) mapping.set(number, item.answer);

            // Segunda via: ligar pela alternativa correcta. A letra do
            // gabarito tem de coincidir com a letra da opção na BD,
            // o que confirma o alinhamento.
            const dbOptions = legacy.flatMap((l) => (l.question?.options || []).map((o) => ({
                number: Number(l.question_number),
                letter: String(o.option_letter || "").toUpperCase(),
                text: o.option_text || ""
            })));

            for (const [, answer] of section.answers) {
                if (!answer.text || normalize(answer.text).length < 8) continue;

                const scored = dbOptions
                    .map((o) => ({ ...o, score: dice(answer.text, o.text) }))
                    .sort((a, b) => b.score - a.score);

                const first = scored[0];
                const second = scored[1];

                if (!first || first.score < 0.72 || mapping.has(first.number)) continue;
                if (second && first.score - second.score < 0.05) continue;
                if (first.letter !== answer.letter) continue;

                mapping.set(first.number, answer);
                checks.push({ number: first.number, score: first.score, via: "option" });
            }
        } else {
            for (const [number, answer] of section.answers) {
                if (!dbStatements.some((d) => d.number === number)) continue;
                mapping.set(number, answer);
                checks.push({ number, score: 1 });
            }
        }

        const scores = checks.filter((c) => c.score > 0 && !c.ambiguous).map((c) => c.score);
        const avg = scores.length ? scores.reduce((s, c) => s + c, 0) / scores.length : 0;
        const coverage = legacy.length ? mapping.size / legacy.length : 0;

        // Só se aceita o alinhamento por texto (o gabarito traz os
        // enunciados). Sem enunciados não há como garantir que o
        // número da questão no PDF é o mesmo da base.
        const ok = useText
            && mapping.size >= Math.max(3, Math.ceil(legacy.length * 0.5))
            && avg >= 0.85;

        console.log(
            `${String(examId).padStart(4)} ${exam.status.padEnd(9)} ` +
            `${String(exam.title).slice(0, 46).padEnd(46)} ` +
            `sec=${String(section.label).slice(0, 18).padEnd(18)} ` +
            `gab=${String(section.answers.size).padStart(3)}/${String(legacy.length).padStart(3)} ` +
            `ligadas=${String(mapping.size).padStart(3)} avg=${avg.toFixed(2)} ` +
            `${useText ? "texto" : "nº"} ${ok ? "OK" : "REJEITADO"}`
        );

        if (VERBOSE && !ok) {
            for (const c of checks.filter((x) => !x.score || x.score < 0.72 || x.ambiguous).slice(0, 6)) {
                console.log(`      sim=${(c.score ?? 0).toFixed(2)} ` +
                    `BD="${String(c.dbStatement).slice(0, 60)}" GAB="${String(c.sourceStatement).slice(0, 60)}"`);
            }
        }

        report.push({
            examId, title: exam.title, section: section.label,
            answers: section.answers.size, legacy: legacy.length,
            linked: mapping.size, avg, ok
        });

        if (!APPLY || !ok) continue;

        // ------- aplicação -------
        const log = { text: 0, letter: 0, overrides: 0 };
        const legacyChanges = [];
        const extractedChanges = [];

        for (const [number, answer] of [...mapping].sort((a, b) => a[0] - b[0])) {
            const link = legacy.find((l) => Number(l.question_number) === number);
            if (link) {
                const options = link.question?.options || [];
                const target = chooseOption(options, answer, log);
                if (target) {
                    const current = options.filter((o) => o.is_correct === true);
                    if (!(current.length === 1 && current[0].id === target.id)) {
                        legacyChanges.push({ options, target });
                    }
                }
            }

            const question = extracted.find((q) => Number(q.question_number) === number);
            if (question) {
                // Nas questões extraídas só se aplica quando o
                // enunciado também coincide.
                const same = !useText || (
                    answer.statement
                    && dice(answer.statement, question.statement) >= 0.72
                );
                if (!same) continue;

                const options = question.options || [];
                const target = chooseOption(options, answer, log);
                if (target) {
                    const current = options.filter((o) => o.is_correct === true);
                    if (!(current.length === 1 && current[0].id === target.id)) {
                        extractedChanges.push({ options, target });
                    }
                }
            }
        }

        for (const change of legacyChanges) await setCorrect(change.options, change.target);
        for (const change of extractedChanges) await setCorrect(change.options, change.target);

        // documento do gabarito
        const original = path.basename(source.file);
        const document = await ExamDocument.findOne({
            where: { exam_id: examId, document_type: "answer_key", original_name: original }
        });
        const parsedAnswers = Object.fromEntries(
            [...section.answers].map(([n, a]) => [n, a.letter])
        );

        if (document) {
            await document.update({
                parsed_answers: JSON.stringify(parsedAnswers),
                status: "processed"
            });
        } else {
            const base = (exam.title || `exame-${examId}`)
                .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
                .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
            const fileName = `${Date.now()}-${base}-gabarito.pdf`;
            const destination = path.join(UPDIR, fileName);
            if (!fs.existsSync(destination)) fs.copyFileSync(source.file, destination);

            await ExamDocument.create({
                exam_id: examId,
                file_name: fileName,
                original_name: original,
                file_path: path.relative(process.cwd(), destination).split(path.sep).join("/"),
                file_type: "application/pdf",
                file_size: fs.statSync(destination).size,
                pages: null,
                document_type: "answer_key",
                parsed_answers: JSON.stringify(parsedAnswers),
                status: "processed"
            });
        }

        console.log(
            `      APLICADO legacy=${legacyChanges.length} extraídas=${extractedChanges.length} ` +
            `texto=${log.text} letra=${log.letter} trocas=${log.overrides}`
        );
    }
}

fs.writeFileSync(
    ".scratch/fill-keys-report.json",
    JSON.stringify(report, null, 1)
);

const accepted = report.filter((r) => r.ok);
console.log(`\nsecções=${report.length} aceites=${accepted.length} rejeitadas=${report.length - accepted.length}`);
console.log(APPLY ? "MODO: apply" : "MODO: dry-run (use --apply)");

await sequelize.close();
