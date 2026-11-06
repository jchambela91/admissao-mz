// =====================================================
// GABARITOS OCR (páginas de resultado do Passei)
//
// Lê .scratch/u2/*.json (produzidos por
// scripts/ocr_passei_results.py) e aplica as letras às
// questões dos exames, validando o alinhamento pelo
// enunciado.
//
// Uso:
//   node scripts/apply_ocr_keys.mjs            (dry-run)
//   node scripts/apply_ocr_keys.mjs --apply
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

const APPLY = process.argv.includes("--apply");
const DIR = ".scratch/u2";

// Letras confirmadas à mão: o OCR da página inteira falhou a linha
// "Correta: X" (badge tapado pelos ícones ou cabeçalho da pergunta
// cortado na mudança de página). Cada valor foi lido no recorte do
// bloco e conferido contra o texto da alternativa na base.
const OVERRIDES = {
    488: { 11: "B", 20: "C" },
    473: { 11: "C", 27: "B", 31: "D" },
    462: { 13: "D", 22: "C" },
    456: { 40: "B" },
    439: { 40: "B" },
    425: { 18: "C", 20: "D" },
    408: { 6: "B", 13: "C", 20: "E", 47: "B", 54: "C" },
    385: { 11: "B", 19: "B", 41: "B" },
    338: { 28: "A" }
};

const normalize = (v) => String(v || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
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

const SOURCES = [
    { json: "acipol-2010-variante-poca-nica-pdf.json", exam: 488, pdf: "ACIPOL · 2010 · Variante ÉPOCA ÚNICA.pdf" },
    { json: "acipol-2011-variante-poca-nica-pdf.json", exam: 473, pdf: "ACIPOL · 2011 · Variante ÉPOCA ÚNICA.pdf" },
    { json: "acipol-2012-variante-poca-nica-pdf.json", exam: 462, pdf: "ACIPOL · 2012 · Variante ÉPOCA ÚNICA.pdf" },
    { json: "acipol-2013-variante-poca-pdf.json", exam: 456, pdf: "ACIPOL · 2013 · Variante ÉPOCA.pdf" },
    { json: "acipol-2014-variante-normal-pdf.json", exam: 439, pdf: "ACIPOL · 2014 · Variante Normal.pdf" },
    { json: "acipol-2015-variante-normal-pdf.json", exam: 425, pdf: "ACIPOL · 2015 · Variante Normal.pdf" },
    { json: "acipol-2016-variante-normal-pdf.json", exam: 408, pdf: "ACIPOL · 2016 · Variante Normal.pdf" },
    { json: "acipol-2017-variante-normal-pdf.json", exam: 385, pdf: "ACIPOL · 2017 · Variante Normal.pdf" },
    { json: "acipol-2019-variante-normal-pdf.json", exam: 338, pdf: "ACIPOL · 2019 · Variante Normal.pdf" },
    { json: "640-ensino-superior-acipol-matem-tica-2023-poca-nica-enuncia.json", exam: 239, pdf: "640_Ensino_Superior_ACIPOL_Matemática_2023_ÉPOCA_ÚNICA_enunciado.pdf" },
    { json: "640-ensino-superior-acipol-matem-tica-2025-poca-nica-enuncia.json", exam: 192, pdf: "640_Ensino_Superior_ACIPOL_Matemática_2025_ÉPOCA_ÚNICA_enunciado.pdf" }
];

const examQuestions = async (examId) => ExamQuestion.findAll({
    where: { exam_id: examId },
    include: [{
        model: Question,
        as: "question",
        include: [{ model: QuestionOption, as: "options" }]
    }],
    order: [["question_number", "ASC"]]
});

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

const report = [];

for (const source of SOURCES) {
    const file = path.join(DIR, source.json);
    if (!fs.existsSync(file)) {
        console.log(`FALTA JSON ${source.json}`);
        continue;
    }

    const entries = JSON.parse(fs.readFileSync(file, "utf8"));
    const blockKeys = fs.existsSync(path.join(DIR, "block-keys.json"))
        ? JSON.parse(fs.readFileSync(path.join(DIR, "block-keys.json"), "utf8"))
        : {};
    const exam = await Exam.findByPk(source.exam);
    if (!exam) {
        console.log(`FALTA EXAME ${source.exam}`);
        continue;
    }

    const links = await examQuestions(source.exam);
    const byNumber = new Map(links.map((l) => [Number(l.question_number), l]));

    const mapping = new Map();
    const notes = [];
    const scores = [];

    // As letras dos blocos recortados confirmam as da página inteira
    // (nunca discordaram) e cobrem as que a página não leu.
    const blocks = blockKeys[source.exam]?.keys || {};
    for (const [number, letter] of Object.entries(blocks)) {
        mapping.set(Number(number), letter);
    }
    for (const [number, letter] of Object.entries(OVERRIDES[source.exam] || {})) {
        mapping.set(Number(number), letter);
    }

    for (const entry of entries) {
        if (!entry.letra) {
            notes.push(`Q${entry.n}: sem letra no OCR`);
            continue;
        }

        const direct = byNumber.get(entry.n);
        let chosen = null;
        const snippet = String(entry.enunciado || "").replace(/\.\.\.$/, "").trim();

        if (snippet.length >= 25) {
            const ranked = links
                .map((l) => ({ number: Number(l.question_number), score: dice(snippet, l.question?.statement || "") }))
                .sort((a, b) => b.score - a.score);

            const best = ranked[0];
            const bestDirect = ranked.find((r) => r.number === entry.n);
            scores.push(best?.score || 0);

            if (best && best.score >= 0.55 && best.number !== entry.n && best.score - (bestDirect?.score || 0) >= 0.08) {
                notes.push(`Q${entry.n}: alinhado por enunciado -> Q${best.number} (${best.score.toFixed(2)} vs ${(bestDirect?.score || 0).toFixed(2)})`);
                chosen = byNumber.get(best.number);
            }
        }

        if (!chosen) chosen = direct;
        if (!chosen) {
            notes.push(`Q${entry.n}: questão inexistente na BD`);
            continue;
        }

        if (mapping.has(Number(chosen.question_number))) {
            notes.push(`Q${entry.n}: duplicado de Q${chosen.question_number}`);
            continue;
        }

        mapping.set(Number(chosen.question_number), entry.letra);
    }

    const total = links.length;
    const ratio = total ? mapping.size / total : 0;

    let missingLetters = 0;
    for (const [number, letter] of mapping) {
        const link = byNumber.get(number);
        const option = (link.question.options || []).find(
            (o) => String(o.option_letter).toUpperCase() === letter
        );
        if (!option) {
            missingLetters++;
            notes.push(`Q${number}: alternativa ${letter} não existe na BD`);
        }
    }

    const meanScore = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;
    const ok = ratio >= 1 && missingLetters === 0 && (meanScore === 0 || meanScore >= 0.55);

    console.log(
        `${String(source.exam).padStart(4)} ${String(exam.title).slice(0, 44).padEnd(44)} ` +
        `ligadas=${String(mapping.size).padStart(3)}/${String(total).padStart(3)} ` +
        `(${(ratio * 100).toFixed(0)}%) texto=${(meanScore * 100).toFixed(0)}% ` +
        `${ok ? "OK" : "REJEITADO"}`
    );

    if (notes.length) console.log("     " + notes.slice(0, 6).join("\n     "));

    report.push({ exam: source.exam, title: exam.title, linked: mapping.size, total, ratio, meanScore, ok, notes });

    if (!APPLY || !ok) continue;

    let changed = 0;
    for (const [number, letter] of mapping) {
        const link = byNumber.get(number);
        const options = link.question.options || [];
        const target = options.find((o) => String(o.option_letter).toUpperCase() === letter);
        if (!target) continue;
        changed += await setCorrect(options, target);

        const extracted = await ExtractedQuestion.findOne({
            where: { exam_id: source.exam, question_number: number },
            include: [{ model: ExtractedQuestionOption, as: "options" }]
        });
        if (extracted && dice(link.question.statement, extracted.statement) >= 0.8) {
            const extTarget = (extracted.options || []).find(
                (o) => String(o.option_letter).toUpperCase() === letter
            );
            if (extTarget) await setCorrect(extracted.options || [], extTarget);
        }
    }

    const parsedAnswers = Object.fromEntries([...mapping].map(([n, l]) => [n, l]));
    const pdfPath = path.join(
        String.raw`D:\Admissao MZ\Exames\UPLOAD_2. 23.10.2026\Matetamtica\Resposta`,
        source.pdf
    );

    const document = await ExamDocument.findOne({
        where: { exam_id: source.exam, document_type: "answer_key", original_name: source.pdf }
    });

    const values = {
        parsed_answers: JSON.stringify(parsedAnswers),
        status: "processed",
        notes: "Gabarito extraído por OCR da página de resultados do Passei."
    };

    if (document) await document.update(values);
    else {
        await ExamDocument.create({
            exam_id: source.exam,
            file_name: source.pdf,
            original_name: source.pdf,
            file_path: path.relative(process.cwd(), pdfPath).split(path.sep).join("/"),
            file_type: "application/pdf",
            file_size: fs.existsSync(pdfPath) ? fs.statSync(pdfPath).size : 0,
            pages: null,
            document_type: "answer_key",
            ...values
        });
    }

    console.log(`      APLICADO: ${mapping.size} respostas (${changed} opções alteradas)`);
}

fs.writeFileSync(".scratch/u2-ocr-apply.json", JSON.stringify(report, null, 1));

const accepted = report.filter((r) => r.ok);
console.log(`\nfontes=${report.length} aceites=${accepted.length} rejeitadas=${report.length - accepted.length}`);
console.log(APPLY ? "MODO: apply" : "MODO: dry-run (use --apply)");

await sequelize.close();
