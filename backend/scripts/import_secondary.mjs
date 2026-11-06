/**
 * Importa os exames do ensino secundário (12ª, 9ª e 6ª classe)
 * da pasta "EXAMES 12 CLASSE - 05-11-2026".
 *
 * Para cada par enunciado + caderno de respostas:
 *   OCR (quando a digitalização não tem texto) -> upload ->
 *   extracção -> aplicação das respostas -> aprovação -> publicação.
 *
 * Exames sem caderno são carregados na mesma (enunciado + questões)
 * e ficam em revisão: a rota de vendas só mostra exames publicados
 * com gabarito, por isso não aparecem à venda até haver respostas.
 *
 * Uso:
 *   node scripts/import_secondary.mjs            (simulação)
 *   node scripts/import_secondary.mjs --apply    (grava)
 *   node scripts/import_secondary.mjs --apply --limit=10
 *   node scripts/import_secondary.mjs --apply --no-ocr
 */

import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

import {
    sequelize,
    University,
    Subject,
    Exam,
    ExamDocument
} from "../src/models/index.js";

import ExamImportService from "../src/services/examImportService.js";
import ExamDocumentService from "../src/services/examDocumentService.js";
import ExamService from "../src/services/examService.js";
import PdfExtractionService from "../src/services/pdfExtractionService.js";

const APPLY = process.argv.includes("--apply");

// Modo catálogo: só carrega os PDFs (enunciado + caderno) e
// publica no painel de vendas, sem extrair questões.
const CATALOG = process.argv.includes("--catalog");

// Publicar um exame com 1 ou 2 questões lia o caderno todo e
// vendia quase nada; abaixo deste limite fica em revisão.
const MIN_PUBLISH = 10;
const NO_OCR = process.argv.includes("--no-ocr");
const FORCE = process.argv.includes("--force");
const LIMIT = Number(
    process.argv.find((a) => a.startsWith("--limit="))?.split("=")[1] || 0
);

const ROOT =
    process.env.SEC_FOLDER ||
    "D:/Admissao MZ/TODOS EXAMES RETIFICADOS/EXAMES 12 CLASSE - 05-11-2026/EXAMES 12";

const CACHE = path.resolve(".scratch/sec-ocr");
const TMP = path.resolve(".scratch/sec-tmp");

const PYTHON = path.resolve(".venv-ocr/Scripts/python.exe");
const OCR_SCRIPT = path.resolve("scripts/reocr_pdfs.py");

const UNIVERSITY = {
    name: "Escola Secundária",
    short_name: "ES",
    slug: "escola-secundaria",
    description: "Exames nacionais do ensino secundário (6ª, 9ª e 12ª classe)."
};

const slugify = (value) =>
    String(value || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-zA-Z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .toLowerCase();

const root = (dir) => (path.isAbsolute(dir) ? dir : path.resolve(dir));

const walk = (dir) => {
    if (!fs.existsSync(dir)) return [];

    const out = [];

    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);

        if (entry.isDirectory()) out.push(...walk(full));
        else if (/\.pdf$/i.test(entry.name)) out.push(full);
    }

    return out;
};

/** "1ª_Chamada_-_Ciências" / "I" -> { number: "1", variant: "Ciências" } */
const parseChamada = (raw) => {
    const text = String(raw || "").replace(/[_-]+/g, " ").trim();
    const lower = text.toLowerCase();

    let number = "";

    if (/\b(3|iii)\b/.test(lower)) number = "3";
    else if (/\b(2|ii)\b/.test(lower)) number = "2";
    else if (/\b(1|i)\b/.test(lower)) number = "1";

    const variant = /ci[êe]ncias/i.test(text)
        ? "Ciências"
        : /letras/i.test(text)
            ? "Letras"
            : "";

    return { number, variant, label: chamadaLabel(number, variant) };
};

const chamadaLabel = (number, variant) => {
    const base = !number
        ? ""
        : number === "1"
            ? "1ª Chamada"
            : number === "2"
                ? "2ª Chamada"
                : `${number}ª Chamada`;

    return [base, variant].filter(Boolean).join(" · ");
};

/** Lê o nome do enunciado: 1579_12ª_Classe_..._Matemática_2010_1ª_Chamada.pdf */
const parseEnunciado = (file) => {
    const base = path.basename(file);

    const match = base.match(
        /^(\d+)_(\d+)ª_Classe_Escola_Secundária_(.+)_(\d{4})_(.+)_enunciado\.pdf$/i
    );

    if (!match) return null;

    return {
        file,
        id: Number(match[1]),
        classe: Number(match[2]),
        subject: match[3].replace(/_/g, " ").trim(),
        year: Number(match[4]),
        ...parseChamada(match[5])
    };
};

/** Lê o nome do caderno: AdmissaoMZ_Filosofia_12_2002_II_Resolvido.pdf */
const parseResolvido = (file) => {
    const base = path.basename(file);

    const match = base.match(/^AdmissaoMZ_(.+)_12_(\d{4})_([^_]+)_Resolvido\.pdf$/i);

    if (!match) return null;

    return {
        file,
        subject: match[1].replace(/_/g, " ").trim(),
        year: Number(match[2]),
        ...parseChamada(match[3])
    };
};

const keyOf = (row) =>
    `${slugify(row.subject)}|${row.year}|${row.number}`;

/** Texto útil do PDF (ou null quando é uma imagem digitalizada). */
const readableText = async (file) => {
    try {
        const { text } = await PdfExtractionService.readPdf(file);
        return text || "";
    } catch {
        return "";
    }
};

const ocrFile = async (file) => {
    const name = path.basename(file);
    const target = path.join(CACHE, name);

    if (fs.existsSync(target)) return target;

    const work = path.join(TMP, slugify(name));
    const out = path.join(CACHE, "out", slugify(name));

    fs.mkdirSync(work, { recursive: true });
    fs.mkdirSync(out, { recursive: true });

    const copy = path.join(work, name);
    fs.copyFileSync(file, copy);

    try {
        execFileSync(PYTHON, [OCR_SCRIPT, work, out], {
            stdio: "ignore",
            timeout: 600000
        });
    } catch (error) {
        console.warn(`   OCR falhou em ${name}: ${error.message}`);
        return null;
    }

    const produced = walk(out)[0];

    if (!produced) return null;

    fs.copyFileSync(produced, target);

    return target;
};

// O ExamDocumentService guarda `filename` (ficheiro no disco)
// e `originalname` (nome mostrado); ambos têm de existir.
const filePayload = (file) => ({
    path: file,
    filename: path.basename(file),
    originalname: path.basename(file),
    mimetype: "application/pdf",
    size: fs.statSync(file).size
});

const ensureUniversity = async () => {
    const existing = await University.findOne({ where: { slug: UNIVERSITY.slug } });

    if (existing) return existing;

    if (!APPLY) return { id: null, ...UNIVERSITY };

    return University.create({ ...UNIVERSITY, status: true });
};

const ensureSubject = async (name) => {
    const existing = await Subject.findOne({ where: { name } });

    if (existing) return existing;

    if (!APPLY) return { id: null, name };

    return Subject.create({ name, slug: slugify(name), status: true });
};

const ensureExam = async (universityId, subject, classe, year, label) => {
    const title = `${classe}ª Classe · ${subject.name} · ${year}${label ? ` · ${label}` : ""}`;

    const existing = await Exam.findOne({
        where: { university_id: universityId, subject_id: subject.id, year, title }
    });

    if (existing) return { exam: existing, created: false };

    if (!APPLY) return { exam: { id: null, title, status: "draft" }, created: true };

    const exam = await Exam.create({
        university_id: universityId,
        subject_id: subject.id,
        title: title.slice(0, 180),
        year,
        exam_type: "admission",
        total_questions: 0,
        status: "draft"
    });

    return { exam, created: true };
};

const alreadyLoaded = async (examId, filename) =>
    Boolean(
        await ExamDocument.findOne({
            where: { exam_id: examId, original_name: filename }
        })
    );

const run = async () => {
    if (!fs.existsSync(ROOT)) {
        throw new Error(`Pasta não encontrada: ${ROOT}`);
    }

    fs.mkdirSync(CACHE, { recursive: true });

    // ---------- índice ----------
    const files = walk(ROOT);
    const enunciados = new Map(); // basename -> row (a subpasta RESPOSTA duplica)
    const resolvidos = [];

    for (const file of files) {
        const base = path.basename(file);

        if (/^AdmissaoMZ_.+_Resolvido\.pdf$/i.test(base)) {
            const parsed = parseResolvido(file);
            if (parsed) resolvidos.push(parsed);
            continue;
        }

        if (!/_enunciado\.pdf$/i.test(base)) continue;

        const parsed = parseEnunciado(file);
        if (!parsed) continue;

        // Prefere a cópia fora da pasta de respostas.
        const current = enunciados.get(base);
        if (current && !/RESPOSTA DE EXAMES/i.test(current.file)) continue;

        enunciados.set(base, parsed);
    }

    const enunciadosByKey = new Map();
    for (const row of enunciados.values()) {
        const key = keyOf(row);
        if (!enunciadosByKey.has(key)) enunciadosByKey.set(key, []);
        enunciadosByKey.get(key).push(row);
    }

    const resolvidosByKey = new Map();
    for (const row of resolvidos) {
        const key = keyOf(row);
        if (!resolvidosByKey.has(key)) resolvidosByKey.set(key, []);
        resolvidosByKey.get(key).push(row);
    }

    const university = await ensureUniversity();

    const report = {
        aplicado: APPLY,
        universidade: university.name,
        enunciados: enunciados.size,
        resolvidos: resolvidos.length,
        processados: 0,
        publicados: [],
        em_revisao: [],
        sem_questoes: [],
        sem_respostas: [],
        ambiguos: [],
        falhas: []
    };

    // Pares primeiro (são os que podem ir para venda).
    const tasks = [];

    for (const [key, rows] of enunciadosByKey) {
        const answers = resolvidosByKey.get(key) || [];

        if (rows.length === 1) {
            tasks.push({
                row: rows[0],
                answers: answers.length === 1 ? answers[0] : null,
                ambiguous: answers.length > 1
            });
            continue;
        }

        // Vários enunciados para a mesma chave (ex.: Ciências e
        // Letras): só emparelha se houver um caderno por variante.
        for (const row of rows) {
            const sameVariant = answers.filter(
                (a) => (a.variant || "") === (row.variant || "")
            );

            tasks.push({
                row,
                answers: sameVariant.length === 1 ? sameVariant[0] : null,
                ambiguous: sameVariant.length !== 1 && answers.length > 0
            });
        }
    }

    tasks.sort((a, b) => {
        const aHas = a.answers ? 0 : 1;
        const bHas = b.answers ? 0 : 1;
        return aHas - bHas || a.row.classe - b.row.classe || a.row.year - b.row.year;
    });

    const selected = LIMIT > 0 ? tasks.slice(0, LIMIT) : tasks;

    for (const task of selected) {
        const { row, answers } = task;

        if (task.ambiguous) {
            report.ambiguos.push({
                ficheiro: path.basename(row.file),
                motivo: "mais de um enunciado/caderno para a mesma chamada"
            });
            continue;
        }

        const label = row.label;
        const subject = await ensureSubject(row.subject);
        const { exam, created } = await ensureExam(
            university.id,
            subject,
            row.classe,
            row.year,
            label
        );

        const prefix = `${row.classe}ª ${row.subject} ${row.year}${label ? ` ${label}` : ""}`;

        if (!APPLY) {
            console.log(
                `SIMULAÇÃO ${prefix}: ${answers ? "com" : "sem"} gabarito` +
                `${created ? " (criaria exame)" : ""}`
            );
            report.processados += 1;
            continue;
        }

        if (exam.status === "published" && !FORCE) {
            console.log(`IGNORADO ${prefix}: já publicado (#${exam.id})`);
            continue;
        }

        if (CATALOG) {
            // Sem caderno não há nada para vender: fica em revisão.
            if (!answers) {
                report.sem_respostas.push({ id: exam.id, prova: prefix });
                continue;
            }

            try {
                if (!(await alreadyLoaded(exam.id, path.basename(answers.file)))) {
                    await ExamDocumentService.upload(
                        exam.id,
                        filePayload(answers.file),
                        "answer_key"
                    );
                }

                if (!(await alreadyLoaded(exam.id, path.basename(row.file)))) {
                    await ExamDocumentService.upload(
                        exam.id,
                        filePayload(row.file),
                        "exam"
                    );
                }

                await exam.update({ catalog_only: true });

                await ExamService.publish(exam.id);

                report.processados += 1;
                report.publicados.push({ id: exam.id, prova: prefix, questoes: 0 });

                console.log(`CATALOGO #${exam.id} ${prefix}`);
            } catch (error) {
                report.falhas.push({ prova: prefix, erro: error.message });
                console.error(`FALHA #${exam.id} ${prefix}: ${error.message}`);
            }

            continue;
        }

        if (await alreadyLoaded(exam.id, path.basename(row.file))) {
            console.log(`IGNORADO ${prefix}: enunciado já carregado (#${exam.id})`);
            continue;
        }

        try {
            let examFile = row.file;

            if (!NO_OCR) {
                const text = await readableText(examFile);

                if (text.trim().length < 400) {
                    const ocr = await ocrFile(examFile);
                    if (ocr) examFile = ocr;
                }
            }

            const result = await ExamImportService.importWithAnswers(
                exam.id,
                filePayload(examFile),
                answers ? filePayload(answers.file) : null
            );

            report.processados += 1;

            if (result.publicado && result.total_questoes < MIN_PUBLISH) {
                await exam.update({ status: "review" });

                report.em_revisao.push({
                    id: exam.id,
                    prova: prefix,
                    extraidas: result.extraidas,
                    respostas: result.respostas,
                    motivo: `só ${result.total_questoes} questões com gabarito (mínimo ${MIN_PUBLISH})`
                });

                console.log(
                    `REVISAO #${exam.id} ${prefix}: só ${result.total_questoes} questões com gabarito`
                );
            } else if (result.publicado) {
                report.publicados.push({
                    id: exam.id,
                    prova: prefix,
                    questoes: result.total_questoes
                });
                console.log(`PUBLICADO #${exam.id} ${prefix}: ${result.total_questoes} questões`);
            } else if (result.extraidas === 0) {
                report.sem_questoes.push({ id: exam.id, prova: prefix });
                console.log(`SEM QUESTÕES #${exam.id} ${prefix}`);
            } else {
                report.em_revisao.push({
                    id: exam.id,
                    prova: prefix,
                    extraidas: result.extraidas,
                    respostas: result.respostas,
                    motivo: result.avisos[0] || "gabarito incompleto"
                });
                console.log(
                    `REVISAO #${exam.id} ${prefix}: ${result.extraidas} questões, ` +
                    `${result.respostas} respostas`
                );
            }
        } catch (error) {
            report.falhas.push({ prova: prefix, erro: error.message });
            console.error(`FALHA #${exam.id} ${prefix}: ${error.message}`);

            try {
                await exam.update({ status: "review" });
            } catch {
                /* nada a fazer */
            }
        }
    }

    console.log(JSON.stringify(report, null, 2));

    await sequelize.close();
};

run().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
});
