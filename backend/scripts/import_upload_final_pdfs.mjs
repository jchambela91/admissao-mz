// =====================================================
// IMPORTAÇÃO FINAL DOS PDFs — ADMISSAO-MZ UPLOAD FINAL
//
// 1. Usa o mapeamento do backup (_backup_before_pdf_import.sql)
//    para ligar cada PDF ao exame certo (enunciado / gabarito).
// 2. Para os PDFs fora do backup, lê universidade, disciplina,
//    ano e tipo do nome do ficheiro; os simulados AdmissaoMZ
//    são ligados pelo número ao exame já importado do Excel.
// 3. PDFs sem exame correspondente criam um exame de catálogo
//    (catalog_only) publicado — é o material vendido no painel.
//
// Uso:
//   node scripts/import_upload_final_pdfs.mjs           (dry-run)
//   node scripts/import_upload_final_pdfs.mjs --apply
// =====================================================

import "dotenv/config";
import fs from "fs";
import path from "path";

import {
    sequelize,
    University,
    Subject,
    Exam,
    ExamDocument
} from "../src/models/index.js";

import PdfExtractionService from "../src/services/pdfExtractionService.js";

const SOURCE = "D:/Projectos/ADMISSAO-MZ UPLOAD FINAL/exams";
const DEST = path.resolve("src/uploads/exams");
const DUMP = "_backup_before_pdf_import.sql";
const APPLY = process.argv.includes("--apply");

const fold = (value) =>
    String(value ?? "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[\s_]+/g, " ")
        .trim();

const slug = (value) =>
    String(value ?? "")
        .replace(/[<>:"/\\|?*\u0000-\u001F]/g, "-")
        .replace(/\s+/g, "_")
        .slice(0, 110);

const isKeyName = (name) =>
    /resolucao|resolvido|correccao|gabarito|resposta|answer[-_ ]?key|solucao/i.test(name);


// -----------------------------------------------------
// BACKUP: exames e documentos
// -----------------------------------------------------

const dump = fs.readFileSync(DUMP, "utf8");

const backupExams = new Map();
{
    const re = /\((\d+),(\d+),(\d+),'((?:[^'\\]|\\.)*)',(\d+),'admission',([^,]*),[^,]*,\d+,'(published|review|draft|inactive)',(\d)/g;
    let m;
    while ((m = re.exec(dump))) {
        backupExams.set(+m[1], {
            id: +m[1],
            university_id: +m[2],
            subject_id: +m[3],
            title: m[4].replace(/\\'/g, "'"),
            year: +m[5]
        });
    }
}

const backupDocs = [];
{
    const re = /\((\d+),(\d+),'([^']*)','([^']*)','((?:[^'\\]|\\.)*)','application\/pdf',\d+,([^,]*),'([^']*)','[\d\-: ]*','[\d\-: ]*','(exam|answer_key)'/g;
    let m;
    while ((m = re.exec(dump))) {
        backupDocs.push({
            examId: +m[2],
            file_name: m[3],
            original_name: m[4],
            document_type: m[8]
        });
    }
}

console.log(
    `backup: ${backupExams.size} exames, ${backupDocs.length} documentos`
);


// -----------------------------------------------------
// BASE DE DADOS
// -----------------------------------------------------

const universities = await University.findAll();
const subjects = await Subject.findAll();
const dbExams = await Exam.findAll();

const examKey = (uni, sub, year) => `${uni}|${sub}|${year}`;

const examIndex = new Map();
for (const exam of dbExams) {
    const key = examKey(exam.university_id, exam.subject_id, exam.year);
    if (!examIndex.has(key)) examIndex.set(key, []);
    examIndex.get(key).push(exam);
}

const findDbExam = ({ universityId, subjectId, year, title = "" }) => {
    const candidates = examIndex.get(examKey(universityId, subjectId, year)) || [];
    const wanted = fold(title);

    if (wanted) {
        const exact = candidates.find((exam) => fold(exam.title) === wanted);
        if (exact) return exact;
    }

    return candidates.length === 1 ? candidates[0] : null;
};

const matchUniversity = (value) => {
    const wanted = fold(value).replace(/\s/g, "");
    if (!wanted) return null;
    return (
        universities.find((uni) => fold(uni.short_name).replace(/\s/g, "") === wanted) ||
        universities.find((uni) => fold(uni.name).replace(/\s/g, "") === wanted) ||
        null
    );
};

const SUBJECT_ALIASES = {
    musica: "Prova Escrita de Música",
    "prova escrita de musica": "Prova Escrita de Música",
    teatro: "Prova Escrita de Teatro",
    "prova escrita de teatro": "Prova Escrita de Teatro",
    filosofica: "Filosofia",
    "inquerito socio linguistico": "Inquérito Sociolinguístico",
    "inquerito sociolinguistico": "Inquérito Sociolinguístico"
};

const matchSubject = (value) => {
    const wanted = fold(value)
        .replace(/franc s/g, "frances")
        .replace(/\s+/g, " ")
        .replace(/^(.*?)(?: uem| 12 classe| 12classe)$/, "$1")
        .replace(/\s([123])$/, (match, digit) =>
            " " + "I".repeat(Number(digit))
        )
        .trim();

    if (!wanted) return null;

    if (SUBJECT_ALIASES[wanted]) {
        return subjects.find(
            (subject) => fold(subject.name) === fold(SUBJECT_ALIASES[wanted])
        ) || null;
    }

    const variants = [
        wanted,
        wanted.replace(/[\s-]+/g, "-"),
        wanted.replace(/\s+(iii|ii|i)$/g, "-$1"),
        wanted.replace(/^(i{1,3}) (.*)$/, "$2-$1")
    ];

    for (const variant of variants) {
        const found = subjects.find((subject) => fold(subject.name) === variant);
        if (found) return found;
    }

    return (
        subjects.find(
            (subject) =>
                fold(subject.name).replace(/[\s-]+/g, "") ===
                wanted.replace(/[\s-]+/g, "")
        ) || null
    );
};


// -----------------------------------------------------
// PARSER DO NOME DO FICHEIRO
// -----------------------------------------------------

const SIMULADO_SUBJECTS = {
    fisica: "Física",
    quimica: "Química",
    biologia: "Biologia",
    matematica: "Matemática"
};

const parseName = (fileName) => {

    const base = fileName
        .replace(/\.pdf$/i, "")
        .replace(/\s+/g, " ")
        .trim();

    const keyWord = isKeyName(base);
    let match;

    // Simulados AdmissaoMZ (enunciado, gabarito, resolução)
    match = base.match(
        /(fisica|quimica|biologia|matematica)[-_]simulado[-_](\d{1,2})$/i
    ) || base.match(
        /simulado[-_]admissaomz[-_](fisica|quimica|biologia|matematica)[-_](\d{1,2})$/i
    ) || base.match(
        /AdmissaoMZ_(Fisica|Quimica|Biologia|Matematica)_Simulado_(\d{1,2})$/i
    );

    if (match) {
        return {
            simulado: true,
            subject: SIMULADO_SUBJECTS[match[1].toLowerCase()],
            number: match[2].padStart(2, "0"),
            keyWord
        };
    }

    // "100_Ensino_Superior_UEM_Francês_2014_Normal_enunciado"
    match = base.match(
        /^(?:\d+_)?Ensino_Superior_(.+?)_(.+?)_((?:19|20)\d{2})(?:_(?:Normal|I{1,4}))?(?:_enunciado)?$/i
    );

    if (match) {
        return {
            university: match[1],
            subject: match[2],
            year: Number(match[3]),
            keyWord
        };
    }

    // "1792671749678-exame-de-admissao-uem-biologia-i-2026-resolucao"
    match = base.match(
        /^(?:\d+[-_])?exame[-_ ]de[-_ ]admissao[-_ ]([a-z]+)[-_](.+?)[-_]((?:19|20)\d{2})(?:[-_](resolucao|resolvido|correccao|gabarito|resposta))?$/i
    );

    if (match) {
        return {
            university: match[1],
            subject: match[2],
            year: Number(match[3]),
            keyWord
        };
    }

    // "biologia-2011-enunciado-237"
    match = base.match(
        /^([a-zà-ÿ]+(?:[-_ ]i{1,3})?)[-_]((?:19|20)\d{2})[-_]enunciado(?:[-_]\d+)?$/i
    );

    if (match) {
        return {
            subject: match[1],
            year: Number(match[2])
        };
    }

    // "1792139661947-biologia-2017"
    match = base.match(
        /^(?:\d+[-_])([a-zà-ÿ]+(?:[-_ ](?:i{1,3}))?)[-_]((?:19|20)\d{2})(?:[-_]([a-z]))?$/i
    );

    if (match) {
        return {
            subject: match[1],
            year: Number(match[2]),
            keyWord
        };
    }

    // "1791911941566-gabarito-biologia-2019"
    match = base.match(
        /^(?:\d+[-_])(gabarito|resolucao|resolvido)[-_]([a-zà-ÿ]+(?:[-_ ]i{1,3})?)[-_]((?:19|20)\d{2})$/i
    );

    if (match) {
        return {
            subject: match[2],
            year: Number(match[3]),
            keyWord: true
        };
    }

    // "UEM_Fisica_2019_resolucao" / "biologia-2019-gabarito"
    match = base.match(
        /^(?:([A-Za-z]+)[-_])?([A-Za-zÀ-ÿ]+(?:[-_ ]i{1,3})?)[-_]((?:19|20)\d{2})[-_](gabarito|resolucao|resolvido|correccao)$/i
    );

    if (match) {
        return {
            university: match[1],
            subject: match[2],
            year: Number(match[3]),
            keyWord: true
        };
    }

    // "AdmissaoMZ_Historia_UEM_2005_Correcao_Comentada"
    // "AdmissaoMZ_Historia_12Classe_2011_I_Correcao_Comentada"
    match = base.match(
        /^AdmissaoMZ_(.+?)_(UEM|12 ?Classe)_((?:19|20)\d{2})(?:_(I{1,3}))?(?:_Correcao_Comentada)?$/i
    );

    if (match) {
        return {
            university: /12/i.test(match[2]) ? "ES" : match[2],
            subject: match[1],
            year: Number(match[3]),
            keyWord: true
        };
    }

    // "AdmissaoMZ_Geografia_2004_Correcao_Comentada"
    match = base.match(
        /^AdmissaoMZ_(.+?)_((?:19|20)\d{2})(?:_(i{1,3}))?(?:_Correcao_Comentada)?$/i
    );

    if (match) {
        return {
            university: "UEM",
            subject: match[1],
            year: Number(match[2]),
            keyWord: true
        };
    }

    // "Frances_UEM_2004_Correcao_Comentada"
    // "UEM_Ingles_2004_Correccao_Comentada"
    if (/(?:Correcao|Correccao)_Comentada$/i.test(base)) {

        const tokens = base.split("_").filter(Boolean);
        const year = tokens.find((token) => /^(?:19|20)\d{2}$/.test(token));
        const uniToken = tokens.find((token) =>
            /^(uem|up|iscisa|acipol|es)$/i.test(token)
        );
        const subjectTokens = tokens.filter(
            (token) =>
                token !== year &&
                token !== uniToken &&
                !/^(i{1,3}|correcao|correccao|comentada)$/i.test(token)
        );

        if (year && subjectTokens.length) {
            return {
                university: uniToken || "UEM",
                subject: subjectTokens.join(" "),
                year: Number(year),
                keyWord: true
            };
        }
    }

    // "222_12ª_Classe_Escola_Secundária_Francês_2011_II_enunciado"
    match = base.match(
        /^(?:\d+_)?12[ªa]_Classe_(?:Escola_Secundária_)?(.+?)_((?:19|20)\d{2})(?:_(?:I{1,3}))?(?:_enunciado)?$/i
    );

    if (match) {
        return {
            university: "ES",
            subject: match[1],
            year: Number(match[2])
        };
    }

    // "AdmissaoMZ_UEM_2026_Filosofia"
    match = base.match(/^AdmissaoMZ_([A-Z]+)_((?:19|20)\d{2})_(.+)$/i);

    if (match) {
        return {
            university: match[1],
            year: Number(match[2]),
            subject: match[3]
        };
    }

    // -------------------------------------------------
    // ÚLTIMO RECURSO: procurar disciplina/ano no texto
    // -------------------------------------------------

    const normalized = base
        .replace(/[-_]+/g, " ")
        .replace(/\s+/g, " ")
        .toLowerCase();

    const yearMatch = normalized.match(/((?:19|20)\d{2})/);

    if (!yearMatch) return null;

    const university = universities
        .filter((uni) => {
            const short = fold(uni.short_name).replace(/\s/g, "");
            return short.length >= 2 && normalized.replace(/\s/g, "").includes(short);
        })
        .sort((a, b) => fold(b.short_name).length - fold(a.short_name).length)[0];

    const haystack = normalized
        .replace(/franc s/g, "frances")
        .replace(/\s+/g, " ");

    let subject = subjects
        .filter((item) => {
            const name = fold(item.name).replace(/[-_]+/g, " ");
            return name.length >= 4 && haystack.includes(name);
        })
        .sort((a, b) => fold(b.name).length - fold(a.name).length)[0];

    if (!subject) {
        const alias = Object.keys(SUBJECT_ALIASES).find(
            (key) => haystack.includes(key)
        );
        if (alias) subject = matchSubject(SUBJECT_ALIASES[alias]);
    }

    if (!subject) return null;

    return {
        university: university?.short_name || null,
        subject: subject.name,
        year: Number(yearMatch[1]),
        keyWord
    };
};


// -----------------------------------------------------
// CÓPIA E REGISTO
// -----------------------------------------------------

const usedFileNames = new Set(
    fs.readdirSync(DEST).map((name) => name.toLowerCase())
);

const documentRows = await ExamDocument.findAll({
    attributes: ["exam_id", "original_name", "document_type"]
});

const existingKeys = new Set(
    documentRows.map((doc) =>
        `${doc.exam_id}|${fold(doc.original_name)}|${doc.document_type}`
    )
);

const examTypes = new Map();

for (const doc of documentRows) {
    if (!examTypes.has(doc.exam_id)) examTypes.set(doc.exam_id, new Set());
    examTypes.get(doc.exam_id).add(doc.document_type);
}

const hasType = (examId, type) =>
    Boolean(examTypes.get(examId)?.has(type));

const markType = (examId, type) => {
    if (!examTypes.has(examId)) examTypes.set(examId, new Set());
    examTypes.get(examId).add(type);
};

const copyPdf = (fileName) => {

    const source = path.join(SOURCE, fileName);
    const clean = slug(fileName.replace(/\.pdf$/i, "")) + ".pdf";

    let target = clean;
    let suffix = 1;

    while (usedFileNames.has(target.toLowerCase())) {
        target = `${clean.replace(/\.pdf$/i, "")}-${suffix}.pdf`;
        suffix += 1;
    }

    usedFileNames.add(target.toLowerCase());

    if (APPLY) {
        fs.copyFileSync(source, path.join(DEST, target));
    }

    return target;
};

const report = {
    documentos: 0,
    enunciados: 0,
    gabaritos: 0,
    catalogos_criados: 0,
    catalogos: [],
    sem_mapeamento: []
};

const attach = async (exam, fileName, documentType, dedupe = false) => {

    const key = `${exam.id}|${fold(fileName)}|${documentType}`;

    if (existingKeys.has(key)) return false;

    // Duplicados do mesmo exame/tipo (o mesmo caderno
    // carregado em dois nomes): fica o primeiro.
    if (dedupe && hasType(exam.id, documentType)) return false;

    existingKeys.add(key);
    markType(exam.id, documentType);

    const sourcePath = path.join(SOURCE, fileName);
    const stat = fs.statSync(sourcePath);
    const storedName = copyPdf(fileName);

    if (APPLY) {
        await ExamDocument.create({
            exam_id: exam.id,
            file_name: storedName,
            original_name: fileName,
            file_path: `src/uploads/exams/${storedName}`,
            file_type: "application/pdf",
            file_size: stat.size,
            pages: null,
            document_type: documentType,
            parsed_answers: null,
            status: "processed"
        });
    }

    report.documentos += 1;
    if (documentType === "answer_key") report.gabaritos += 1;
    else report.enunciados += 1;

    return true;
};

const createCatalogue = async ({ title, year, universityId, subjectId }) => {

    const existing = findDbExam({ universityId, subjectId, year, title });
    if (existing) return existing;

    if (!APPLY) {
        report.catalogos_criados += 1;
        report.catalogos.push(`${universityId}/${subjectId}/${year} ${title}`);
        const ghost = { id: -report.catalogos_criados };
        examIndex.set(examKey(universityId, subjectId, year), [
            ...(examIndex.get(examKey(universityId, subjectId, year)) || []),
            ghost
        ]);
        return ghost;
    }

    const exam = await Exam.create({
        university_id: universityId,
        subject_id: subjectId,
        title: String(title).slice(0, 180),
        year,
        exam_type: "admission",
        duration_minutes: 90,
        total_questions: 0,
        total_marks: 0,
        status: "published",
        catalog_only: true
    });

    examIndex.set(examKey(universityId, subjectId, year), [
        ...(examIndex.get(examKey(universityId, subjectId, year)) || []),
        exam
    ]);

    report.catalogos_criados += 1;
    report.catalogos.push(`${universityId}/${subjectId}/${year} ${title}`);

    return exam;
};


// -----------------------------------------------------
// 1. DOCUMENTOS DO BACKUP
// -----------------------------------------------------

const files = fs.readdirSync(SOURCE).filter((file) =>
    file.toLowerCase().endsWith(".pdf")
);
const fileSet = new Set(files);
const handled = new Set();

for (const doc of backupDocs) {

    if (!fileSet.has(doc.file_name)) continue;

    const meta = backupExams.get(doc.examId);
    if (!meta) continue;

    let exam = findDbExam({
        universityId: meta.university_id,
        subjectId: meta.subject_id,
        year: meta.year,
        title: meta.title
    });

    if (!exam) {
        exam = await createCatalogue({
            title: meta.title,
            year: meta.year,
            universityId: meta.university_id,
            subjectId: meta.subject_id
        });
    }

    await attach(exam, doc.file_name, doc.document_type);
    handled.add(doc.file_name);
}


// -----------------------------------------------------
// 2. PDFs FORA DO BACKUP — PELO NOME
// -----------------------------------------------------

// Os simulados têm enunciado, gabarito e resolução com o
// mesmo número: decide-se pelo texto do PDF.
const simuladoType = async (fileName) => {

    try {
        const pdf = await PdfExtractionService.readPdf(
            path.join(SOURCE, fileName)
        );

        const text = fold(String(pdf.text || "").slice(0, 4000));

        if (/\bgabarito\b|resolucao comentada|correccao comentada|respostas comentadas/.test(text)) {
            return "answer_key";
        }

    } catch (error) {
        // Sem texto: fica como enunciado.
    }

    return "exam";
};

// Ficheiros com nome ilegível (só números): o cabeçalho do
// caderno diz a disciplina e o ano.
const identifyByText = async (fileName) => {

    try {
        const pdf = await PdfExtractionService.readPdf(
            path.join(SOURCE, fileName)
        );

        const text = String(pdf.text || "").replace(/\s+/g, " ");

        const subjectMatch = text.match(
            /Disciplina:\s*([A-Za-zÀ-ÿ0-9 .\-]{2,40})/i
        );
        const yearMatch = text.match(/Ano:\s*((?:19|20)\d{2})/i);

        if (subjectMatch && yearMatch) {
            return {
                university: "UEM",
                subject: subjectMatch[1].trim(),
                year: Number(yearMatch[1]),
                keyWord: false
            };
        }

        const headed = text.match(
            /([A-Za-zÀ-ÿ]+)\s*\|\s*(UEM|UP|ISCISA|ACIPOL)\s*((?:19|20)\d{2})/i
        );

        if (headed) {
            return {
                university: headed[2],
                subject: headed[1],
                year: Number(headed[3]),
                keyWord: /correc|resoluc|gabarito/i.test(text.slice(0, 400))
            };
        }

    } catch (error) {
        // Sem texto: fica sem mapeamento.
    }

    return null;
};

for (const fileName of files) {

    if (handled.has(fileName)) continue;

    const parsed =
        parseName(fileName) || await identifyByText(fileName);

    if (!parsed) {
        report.sem_mapeamento.push(fileName);
        continue;
    }

    // ---------------------------------------------
    // SIMULADO
    // ---------------------------------------------

    if (parsed.simulado) {

        const subject = matchSubject(parsed.subject);
        const title =
            `Simulado AdmissaoMZ — ${parsed.subject} ${parsed.number}`;

        const exam = dbExams.find(
            (item) =>
                item.subject_id === subject?.id &&
                fold(item.title) === fold(title)
        );

        if (!exam) {
            // Simulado sem exame importado: fica no
            // catálogo de venda (como os exames antigos).
            const created = await createCatalogue({
                title,
                year: 2026,
                universityId: 1,
                subjectId: subject.id
            });

            const type = parsed.keyWord
                ? "answer_key"
                : await simuladoType(fileName);

            await attach(created, fileName, type, true);
            handled.add(fileName);
            continue;
        }

        const type = parsed.keyWord
            ? "answer_key"
            : await simuladoType(fileName);

        await attach(exam, fileName, type, true);
        handled.add(fileName);
        continue;
    }

    // ---------------------------------------------
    // EXAME NORMAL
    // ---------------------------------------------

    if (!parsed.subject || !parsed.year) {
        report.sem_mapeamento.push(fileName);
        continue;
    }

    const university = matchUniversity(parsed.university);
    const subject = matchSubject(parsed.subject);

    if (!subject) {
        report.sem_mapeamento.push(fileName);
        continue;
    }

    let exam = null;

    if (university) {
        exam = findDbExam({
            universityId: university.id,
            subjectId: subject.id,
            year: parsed.year
        });
    } else {

        const candidates = dbExams.filter(
            (item) =>
                item.subject_id === subject.id &&
                Number(item.year) === parsed.year
        );

        if (candidates.length === 1) {
            exam = candidates[0];
        } else {
            // Os ficheiros antigos sem universidade vêm,
            // quase todos, da UEM.
            exam =
                candidates.find((item) => item.university_id === 1) ||
                null;
        }
    }

    if (!exam) {
        // Sem universidade no nome: os cadernos antigos
        // da colecção são da UEM.
        const target =
            university || universities.find((item) => item.id === 1);

        if (!target) {
            report.sem_mapeamento.push(fileName);
            continue;
        }

        exam = await createCatalogue({
            title: `Exame de Admissão ${target.short_name || target.name} — ${subject.name} ${parsed.year}`,
            year: parsed.year,
            universityId: target.id,
            subjectId: subject.id
        });
    }

    const type = parsed.keyWord ? "answer_key" : "exam";

    await attach(exam, fileName, type, true);
    handled.add(fileName);
}


// -----------------------------------------------------
// RESUMO
// -----------------------------------------------------

console.log("\n===== RESUMO =====");
console.log({
    documentos: report.documentos,
    enunciados: report.enunciados,
    gabaritos: report.gabaritos,
    catalogos_criados: report.catalogos_criados,
    sem_mapeamento: report.sem_mapeamento.length,
    modo: APPLY ? "apply" : "dry-run"
});

if (report.catalogos.length) {
    console.log("\ncatálogos:");
    report.catalogos.forEach((name) => console.log("  ", name));
}

if (report.sem_mapeamento.length) {
    console.log("\nsem mapeamento:");
    report.sem_mapeamento.slice(0, 60).forEach((name) => console.log(" ", name));
    if (report.sem_mapeamento.length > 60) {
        console.log(`  … e mais ${report.sem_mapeamento.length - 60}`);
    }
}

fs.writeFileSync(
    ".scratch/import-upload-final-pdfs.json",
    JSON.stringify(report, null, 1)
);

await sequelize.close();
