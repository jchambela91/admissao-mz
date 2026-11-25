import fs from "fs";
import ExcelJS from "exceljs";

import sequelize from "../config/database.js";

import {
    University,
    Subject,
    Topic,
    Question,
    QuestionOption,
    Exam,
    ExamQuestion
} from "../models/index.js";

import ExamService from "./examService.js";


// =====================================================
// IMPORTAÇÃO DE EXAMES A PARTIR DE UM FICHEIRO EXCEL
//
// Um único .xlsx compila vários exames:
//   Exame | Universidade | Disciplina | Ano | Questão |
//   Enunciado | Opção A–E | Resposta | Tópico | ...
//
// O serviço divide as linhas por exame (título +
// universidade + disciplina + ano), cria/reutiliza o
// exame, as questões, as alíneas e as respostas, e liga
// tudo em exams / questions / question_options /
// exam_questions.
//
// Reimportar o mesmo exame substitui as questões
// anteriores (não duplica), sem tocar em exames de
// outros ficheiros.
// =====================================================

const OPTION_LETTERS = ["A", "B", "C", "D", "E"];
const MAX_ROWS = 5000;
const DEFAULT_TOPIC = "Geral";


// =====================================================
// TEXTO E CABEÇALHOS
// =====================================================

const fold = (value) =>
    String(value ?? "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();

const normalizeHeader = (value) =>
    fold(value)
        .replace(/[^a-z0-9]+/g, " ")
        .trim();

const slugify = (value) =>
    fold(value)
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 150);


const HEADER_ALIASES = {

    exam: [
        "exame", "titulo do exame", "titulo", "exam",
        "titulo exame", "nome do exame"
    ],

    university: [
        "universidade", "university", "instituicao",
        "sigla da universidade"
    ],

    subject: [
        "disciplina", "subject", "materia", "cadeira"
    ],

    year: [
        "ano", "year", "ano do exame"
    ],

    question: [
        "questao", "questao numero", "numero da questao",
        "numero", "n", "no", "question", "number"
    ],

    statement: [
        "enunciado", "pergunta", "statement", "texto da questao",
        "questao enunciado"
    ],

    options: [
        "opcoes", "alternativas", "opcoes de escolha",
        "alines", "alineas"
    ],

    a: ["opcao a", "alternativa a", "alinea a", "alina a", "a"],
    b: ["opcao b", "alternativa b", "alinea b", "alina b", "b"],
    c: ["opcao c", "alternativa c", "alinea c", "alina c", "c"],
    d: ["opcao d", "alternativa d", "alinea d", "alina d", "d"],
    e: ["opcao e", "alternativa e", "alinea e", "alina e", "e"],

    answer: [
        "resposta", "resposta correta", "gabarito",
        "answer", "correta", "resposta certa"
    ],

    topic: [
        "topico", "tema", "topic"
    ],

    explanation: [
        "explicacao", "resolucao", "explanation", "comentario"
    ],

    difficulty: [
        "dificuldade", "difficulty", "nivel"
    ],

    marks: [
        "pontos", "pontuacao", "cotacao", "marks", "valor"
    ],

    duration: [
        "duracao", "duracao em minutos", "duracao minutos", "duration"
    ],

    examType: [
        "tipo", "tipo de exame", "exam type"
    ]
};

const ALIAS_LOOKUP = (() => {

    const lookup = new Map();

    for (const [key, aliases] of Object.entries(HEADER_ALIASES)) {
        for (const alias of aliases) {
            if (!lookup.has(alias)) lookup.set(alias, key);
        }
    }

    return lookup;

})();


const cellText = (cell) => {

    if (!cell) return "";

    const value = cell.value;

    if (value === null || value === undefined) return "";

    if (typeof value === "string") return value.trim();

    if (typeof value === "number" || typeof value === "boolean") {
        return String(value).trim();
    }

    if (value instanceof Date) {
        return value.toISOString();
    }

    if (typeof value === "object") {

        if (Array.isArray(value.richText)) {
            return value.richText.map((part) => part.text).join("").trim();
        }

        if (value.text !== undefined && value.text !== null) {
            return String(value.text).trim();
        }

        if (value.result !== undefined && value.result !== null) {
            return String(value.result).trim();
        }

        if (value.hyperlink !== undefined && value.hyperlink !== null) {
            return String(value.hyperlink).trim();
        }

    }

    return String(value).trim();
};


const parseNumber = (value) => {

    // Recebe já o texto da célula (ver readRows), não a célula.
    const raw = String(value ?? "")
        .replace(/\s/g, "")
        .replace(",", ".");

    if (!raw) return null;

    const number = Number(raw);

    return Number.isFinite(number) ? number : null;

};

const parseYear = (value) => {

    const match = String(value ?? "").match(/\b(19|20)\d{2}\b/);

    return match ? Number(match[0]) : null;

};

const parseDifficulty = (value) => {

    const raw = fold(value);

    if (!raw) return "medium";

    if (["facil", "easy", "fácil"].some((item) => raw === fold(item))) {
        return "easy";
    }

    if (["dificil", "hard", "difícil"].some((item) => raw === fold(item))) {
        return "hard";
    }

    return "medium";
};

const parseExamType = (value) => {

    const raw = fold(value);

    if (["mock", "teste", "simulado"].includes(raw)) return "mock";

    if (["practice", "pratica", "treino"].includes(raw)) return "practice";

    return "admission";
};


// =====================================================
// LEITURA DA FOLHA
// =====================================================

const findHeaderRow = (worksheet) => {

    const limit = Math.min(worksheet.rowCount, 20);

    let best = null;

    for (let rowNumber = 1; rowNumber <= limit; rowNumber += 1) {

        const row = worksheet.getRow(rowNumber);

        const map = {};
        let score = 0;

        row.eachCell({ includeEmpty: false }, (cell, columnNumber) => {

            const key = ALIAS_LOOKUP.get(normalizeHeader(cellText(cell)));

            if (key && map[key] === undefined) {
                map[key] = columnNumber;
                score += 1;
            }

        });

        // A linha de cabeçalho tem de identificar pelo menos
        // o exame/enunciado e algo mais.
        if (score >= 2 && (!best || score > best.score)) {
            best = { rowNumber, map, score };
        }

    }

    return best;
};


const parseOptionsBlock = (text) => {

    const options = [];

    String(text || "")
        .replace(/\r/g, "")
        .split("\n")
        .forEach((line) => {

            const match = line
                .trim()
                .match(/^([A-Ea-e])\s*[).:\-]\s*(.+)$/);

            if (!match) return;

            options.push({
                letter: match[1].toUpperCase(),
                text: match[2].trim()
            });

        });

    return options;

};


class ExamExcelImportService {

    // =================================================
    // IMPORTAR
    // =================================================

    async importFile(filePath, options = {}) {

        if (!filePath || !fs.existsSync(filePath)) {
            throw new Error("Ficheiro Excel não encontrado no servidor");
        }

        const workbook = new ExcelJS.Workbook();

        try {
            await workbook.xlsx.readFile(filePath);
        } catch (error) {
            throw new Error(
                "Não foi possível ler o ficheiro Excel. " +
                "Guarde-o como .xlsx e tente novamente."
            );
        }


        const worksheet =
            workbook.worksheets.find(
                (sheet) => fold(sheet.name).includes("exame")
            ) || workbook.worksheets[0];

        if (!worksheet) {
            throw new Error("O ficheiro Excel não contém nenhuma folha");
        }

        if (worksheet.rowCount > MAX_ROWS) {
            throw new Error(
                `O ficheiro tem ${worksheet.rowCount} linhas; o máximo é ${MAX_ROWS}.`
            );
        }


        const header = findHeaderRow(worksheet);

        if (!header) {
            throw new Error(
                "Cabeçalho não reconhecido. A primeira linha deve ter " +
                "colunas como Exame, Universidade, Disciplina, Ano, " +
                "Questão, Enunciado, Opção A–E e Resposta."
            );
        }

        const { map } = header;


        if (!map.exam && !map.statement) {
            throw new Error(
                "O cabeçalho precisa de uma coluna \"Exame\" ou \"Enunciado\"."
            );
        }


        const rows = this.readRows(worksheet, header);

        if (!rows.length) {
            throw new Error("O ficheiro não tem linhas de dados");
        }


        const groups = this.groupRows(rows);

        const universities = await University.findAll();
        const subjects = await Subject.findAll();


        const report = {
            total_linhas: rows.length,
            total_exames: groups.length,
            exames_criados: 0,
            exames_atualizados: 0,
            questoes_importadas: 0,
            exames_publicados: 0,
            exams: [],
            errors: rows.flatMap(
                (row) => (row.error
                    ? [{ linha: row.line, mensagem: row.error }]
                    : [])
            )
        };


        for (const group of groups) {

            try {

                const result = await this.importExamGroup(
                    group,
                    universities,
                    subjects,
                    options
                );

                report.exams.push(result.report);

                if (result.report.criado) {
                    report.exames_criados += 1;
                } else {
                    report.exames_atualizados += 1;
                }

                report.questoes_importadas += result.report.questoes;

                if (result.published) {
                    report.exames_publicados += 1;
                }

                report.errors.push(...result.report.erros);

            } catch (error) {

                report.exams.push({
                    titulo: group.title || "(sem título)",
                    universidade: group.university || null,
                    disciplina: group.subject || null,
                    ano: group.year || null,
                    questoes: 0,
                    criado: false,
                    atualizado: false,
                    estado: "erro",
                    avisos: [],
                    erros: [{
                        linha: group.lines[0],
                        mensagem: error.message
                    }]
                });

                report.errors.push({
                    linha: group.lines[0],
                    mensagem: error.message
                });

            }

        }


        return report;
    }


    // =================================================
    // LINHAS
    // =================================================

    readRows(worksheet, header) {

        const { rowNumber, map } = header;

        const rows = [];

        const value = (row, key) =>
            map[key] ? cellText(row.getCell(map[key])) : "";

        // Células do título/universidade/disciplina muitas vezes
        // estão fundidas verticalmente: as linhas seguintes ficam
        // vazias e herdavam um título vazio (cada questão virava
        // um exame diferente). Herda-se o último valor preenchido.
        const previous = {
            title: "",
            university: "",
            subject: "",
            year: null,
            duration: null,
            examType: "admission"
        };


        for (
            let index = rowNumber + 1;
            index <= worksheet.rowCount;
            index += 1
        ) {

            const row = worksheet.getRow(index);

            const statement = value(row, "statement");
            const examTitle = value(row, "exam");

            if (!statement && !examTitle) {
                continue;
            }

            // Ignora uma segunda linha de cabeçalho no meio dos dados.
            if (
                ALIAS_LOOKUP.get(normalizeHeader(statement)) === "statement" &&
                ALIAS_LOOKUP.get(normalizeHeader(examTitle)) === "exam"
            ) {
                continue;
            }


            const options = [];

            for (const letter of OPTION_LETTERS) {

                const text = value(row, letter.toLowerCase());

                if (text) {
                    options.push({ letter, text });
                }

            }


            if (!options.length) {

                const block = value(row, "options");

                if (block) {
                    options.push(...parseOptionsBlock(block));
                }

            }


            const answerRaw = value(row, "answer");

            let answer = "";

            if (/^[A-Ea-e]$/.test(answerRaw.trim())) {

                answer = answerRaw.trim().toUpperCase();

            } else if (answerRaw.trim()) {

                const byText = options.find(
                    (option) =>
                        fold(option.text) === fold(answerRaw)
                );

                if (byText) {
                    answer = byText.letter;
                } else {

                    const prefixed = answerRaw
                        .trim()
                        .match(/^([A-Ea-e])\s*[).:\-]/);

                    if (prefixed) {
                        answer = prefixed[1].toUpperCase();
                    }

                }

            }


            const title = examTitle || previous.title;
            const university =
                value(row, "university") || previous.university;
            const subject =
                value(row, "subject") || previous.subject;
            const year =
                parseYear(value(row, "year")) || previous.year;
            const duration =
                parseNumber(value(row, "duration")) || previous.duration;
            const examType =
                parseExamType(value(row, "examType"));

            previous.title = title;
            previous.university = university;
            previous.subject = subject;
            previous.year = year;
            previous.duration = duration;
            previous.examType = examType;


            rows.push({

                line: index,
                title,
                university,
                subject,
                year,
                duration,
                examType,
                questionNumber: parseNumber(value(row, "question")),
                statement,
                options,
                answer,
                topic: value(row, "topic"),
                explanation: value(row, "explanation"),
                difficulty: parseDifficulty(value(row, "difficulty")),
                marks: parseNumber(value(row, "marks")) || 1,
                error: null

            });

        }

        return rows;
    }


    // =================================================
    // AGRUPAMENTO POR EXAME
    // =================================================

    groupRows(rows) {

        const groups = new Map();

        for (const row of rows) {

            const title = row.title || "";

            const key = [
                fold(title),
                fold(row.university),
                fold(row.subject),
                row.year || ""
            ].join("||");

            if (!groups.has(key)) {

                groups.set(key, {
                    title,
                    university: row.university,
                    subject: row.subject,
                    year: row.year,
                    duration: row.duration,
                    examType: row.examType,
                    rows: [],
                    lines: []
                });

            }

            const group = groups.get(key);

            group.rows.push(row);
            group.lines.push(row.line);

            if (!group.duration && row.duration) {
                group.duration = row.duration;
            }

            if (!group.university && row.university) {
                group.university = row.university;
            }

            if (!group.subject && row.subject) {
                group.subject = row.subject;
            }

            if (!group.year && row.year) {
                group.year = row.year;
            }

        }

        return [...groups.values()];
    }


    // =================================================
    // UM EXAME
    // =================================================

    async importExamGroup(group, universities, subjects, options) {

        const warnings = [];
        const errors = [];


        // ---------------------------------------------
        // UNIVERSIDADE
        // ---------------------------------------------

        const university = await this.resolveUniversity(
            group,
            universities,
            warnings
        );


        // ---------------------------------------------
        // DISCIPLINA
        // ---------------------------------------------

        const subject = await this.resolveSubject(
            group,
            subjects,
            warnings
        );


        // ---------------------------------------------
        // ANO
        // ---------------------------------------------

        const year =
            group.year ||
            this.yearFromRows(group.rows) ||
            parseYear(group.title);

        if (!year) {
            throw new Error(
                "Ano do exame não indicado. Preencha a coluna \"Ano\" " +
                "ou inclua o ano no título (ex.: \"… 2025\")."
            );
        }


        // ---------------------------------------------
        // TÍTULO
        // ---------------------------------------------

        let title = String(group.title || "").trim();

        if (!title) {

            title = `${subject.name} ${year}`;

            warnings.push(
                `Título em falta; usado \"${title}\".`
            );

        }

        title = title.slice(0, 180);


        // ---------------------------------------------
        // QUESTÕES VÁLIDAS
        // ---------------------------------------------

        const prepared = this.prepareQuestions(group, errors);

        if (!prepared.length) {

            throw new Error(
                "Nenhuma questão válida neste exame. " +
                "Cada questão precisa de enunciado, pelo menos duas " +
                "opções com texto e uma resposta entre elas."
            );

        }


        // ---------------------------------------------
        // EXAME EXISTENTE?
        // ---------------------------------------------

        const exam = await this.findExam(
            university.id,
            subject.id,
            year,
            title
        );

        const created = !exam;

        const examRow =
            exam ||
            await Exam.create({
                university_id: university.id,
                subject_id: subject.id,
                title,
                year,
                exam_type: group.examType || "admission",
                duration_minutes: group.duration || null,
                total_questions: 0,
                total_marks: 0,
                status: "draft"
            });


        // ---------------------------------------------
        // GRAVAR QUESTÕES + ALÍNEAS + LIGAÇÕES
        // (numa transacção: se algo falhar, o exame antigo
        // mantém as questões que já tinha)
        // ---------------------------------------------

        const transaction = await sequelize.transaction();

        try {

            // Substituir as questões anteriores deste exame.
            await this.replaceExamQuestions(examRow.id, transaction);

            let marksTotal = 0;

            for (const item of prepared) {

                const topic = await this.resolveTopic(
                    subject.id,
                    item.topic || DEFAULT_TOPIC,
                    transaction
                );


                const question = await Question.create(
                    {
                        topic_id: topic.id,
                        statement: item.statement,
                        type: "multiple_choice",
                        difficulty: item.difficulty,
                        explanation: item.explanation || null,
                        marks: item.marks,
                        status: true
                    },
                    { transaction }
                );


                await QuestionOption.bulkCreate(
                    item.options.map((option) => ({
                        question_id: question.id,
                        option_letter: option.letter,
                        option_text: option.text,
                        is_correct: option.letter === item.answer
                    })),
                    { transaction }
                );


                await ExamQuestion.create(
                    {
                        exam_id: examRow.id,
                        question_id: question.id,
                        question_number: item.number,
                        marks: item.marks
                    },
                    { transaction }
                );


                marksTotal += Number(item.marks) || 0;

            }


            const status =
                examRow.status === "published"
                    ? "published"
                    : "review";


            await examRow.update(
                {
                    title,
                    year,
                    duration_minutes:
                        group.duration || examRow.duration_minutes || null,
                    total_questions: prepared.length,
                    total_marks: marksTotal,
                    status
                },
                { transaction }
            );


            await transaction.commit();

        } catch (error) {

            await transaction.rollback();

            // O exame recém-criado não deve ficar vazio em caso
            // de falha a meio da gravação.
            if (created) {
                await examRow.destroy().catch(() => {});
            }

            throw error;

        }


        // ---------------------------------------------
        // PUBLICAÇÃO (opcional)
        // ---------------------------------------------

        let published = false;

        if (options.publish && examRow.status !== "published") {

            try {

                await ExamService.publish(examRow.id);
                published = true;

            } catch (error) {

                warnings.push(
                    "Exame importado, mas não foi possível publicar " +
                    `automaticamente: ${error.message}`
                );

            }

        }


        return {
            published,
            report: {
                id: examRow.id,
                titulo: examRow.title,
                universidade: university.name,
                disciplina: subject.name,
                ano: year,
                questoes: prepared.length,
                criado: created,
                atualizado: !created,
                estado: published
                    ? "published"
                    : examRow.status,
                avisos: warnings,
                erros: errors
            }
        };
    }


    // =================================================
    // VALIDAR / NUMERAR QUESTÕES
    // =================================================

    prepareQuestions(group, errors) {

        const usedNumbers = new Set();

        let nextNumber = 1;

        const prepared = [];


        for (const row of group.rows) {

            const statement = String(row.statement || "").trim();

            if (!statement) {

                errors.push({
                    linha: row.line,
                    mensagem: "Questão sem enunciado; linha ignorada."
                });

                continue;

            }


            const options = [];

            for (const option of row.options) {

                const text = String(option.text || "").trim();

                if (!text) continue;

                if (
                    options.some(
                        (item) => item.letter === option.letter
                    )
                ) {
                    continue;
                }

                options.push({ letter: option.letter, text });

            }


            if (options.length < 2) {

                errors.push({
                    linha: row.line,
                    mensagem:
                        "Questão com menos de duas opções preenchidas; linha ignorada."
                });

                continue;

            }


            const answer = String(row.answer || "").trim().toUpperCase();

            if (!options.some((option) => option.letter === answer)) {

                errors.push({
                    linha: row.line,
                    mensagem:
                        "Resposta inválida ou ausente; deve ser uma das " +
                        `opções preenchidas (${options.map((item) => item.letter).join(", ")}).`
                });

                continue;

            }


            let number = row.questionNumber;

            if (!Number.isInteger(number) || number < 1) {

                while (usedNumbers.has(nextNumber)) {
                    nextNumber += 1;
                }

                number = nextNumber;

            }


            if (usedNumbers.has(number)) {

                errors.push({
                    linha: row.line,
                    mensagem:
                        `Número de questão ${number} repetido neste exame; linha ignorada.`
                });

                continue;

            }

            usedNumbers.add(number);

            if (number >= nextNumber) {
                nextNumber = number + 1;
            }


            prepared.push({
                number,
                statement,
                options,
                answer,
                topic: row.topic,
                explanation: row.explanation,
                difficulty: row.difficulty,
                marks: row.marks > 0 ? row.marks : 1
            });

        }


        return prepared.sort((a, b) => a.number - b.number);
    }


    // =================================================
    // RECURSOS (universidade, disciplina, tópico)
    // =================================================

    async resolveUniversity(group, universities, warnings) {

        const candidates = [
            group.university,
            this.findNameInTitle(group.title, universities, "short_name"),
            this.findNameInTitle(group.title, universities, "name")
        ].filter(Boolean);


        for (const candidate of candidates) {

            const match = this.matchByName(universities, candidate);

            if (match) return match;

        }


        const name = String(
            group.university ||
            candidates[0] ||
            ""
        ).trim();

        if (!name) {

            throw new Error(
                "Universidade não indicada. Preencha a coluna " +
                "\"Universidade\" (ex.: UEM) ou inclua a sigla no título."
            );

        }


        const university = await University.create({
            name: name.length > 3 ? name : name.toUpperCase(),
            short_name: name.length <= 30 ? name : null,
            slug: await this.uniqueSlug(
                University,
                slugify(name) || "universidade"
            ),
            status: true
        });

        universities.push(university);

        warnings.push(`Universidade \"${university.name}\" criada.`);

        return university;
    }


    async resolveSubject(group, subjects, warnings) {

        const candidates = [
            group.subject,
            this.findNameInTitle(group.title, subjects, "name")
        ].filter(Boolean);


        for (const candidate of candidates) {

            const match = this.matchByName(subjects, candidate);

            if (match) return match;

        }


        const name = String(
            group.subject ||
            candidates[0] ||
            ""
        ).trim();

        if (!name) {

            throw new Error(
                "Disciplina não indicada. Preencha a coluna " +
                "\"Disciplina\" ou inclua o nome da disciplina no título."
            );

        }


        const subject = await Subject.create({
            name,
            slug: await this.uniqueSlug(
                Subject,
                slugify(name) || "disciplina"
            ),
            status: true
        });

        subjects.push(subject);

        warnings.push(`Disciplina \"${subject.name}\" criada.`);

        return subject;
    }


    async resolveTopic(subjectId, name, transaction) {

        const cleanName = String(name || DEFAULT_TOPIC).trim() || DEFAULT_TOPIC;

        let topic = await Topic.findOne({
            where: { subject_id: subjectId, name: cleanName },
            transaction
        });

        if (topic) return topic;


        const baseSlug = slugify(cleanName) || "geral";

        let slug = baseSlug;
        let suffix = 1;

        while (
            await Topic.findOne({
                where: { subject_id: subjectId, slug },
                transaction
            })
        ) {
            suffix += 1;
            slug = `${baseSlug}-${suffix}`;
        }


        topic = await Topic.create(
            {
                subject_id: subjectId,
                name: cleanName,
                slug,
                status: true
            },
            { transaction }
        );

        return topic;
    }


    matchByName(collection, value) {

        const wanted = fold(value);

        if (!wanted) return null;

        return (
            collection.find(
                (item) => fold(item.short_name) === wanted
            ) ||
            collection.find(
                (item) => fold(item.name) === wanted
            ) ||
            collection.find(
                (item) => fold(item.name).includes(wanted)
            ) ||
            collection.find((item) => {
                const name = fold(item.name);
                return name.length >= 3 && wanted.includes(name);
            }) ||
            null
        );
    }


    findNameInTitle(title, collection, field) {

        const haystack = ` ${fold(title)} `;

        if (!haystack.trim()) return null;

        const matches = collection
            .filter((item) => {
                const needle = fold(item[field]);
                return needle.length >= 2 && haystack.includes(needle);
            })
            .sort(
                (a, b) =>
                    fold(b[field]).length - fold(a[field]).length
            );

        return matches.length ? matches[0][field] : null;
    }


    yearFromRows(rows) {

        for (const row of rows) {
            if (row.year) return row.year;
        }

        return null;
    }


    async uniqueSlug(Model, base) {

        let slug = base;
        let suffix = 1;

        while (await Model.findOne({ where: { slug } })) {
            suffix += 1;
            slug = `${base}-${suffix}`;
        }

        return slug;
    }


    // =================================================
    // EXAME EXISTENTE / SUBSTITUIÇÃO
    // =================================================

    async findExam(universityId, subjectId, year, title) {

        const candidates = await Exam.findAll({
            where: {
                university_id: universityId,
                subject_id: subjectId,
                year
            }
        });

        const wanted = fold(title);

        return (
            candidates.find(
                (item) => fold(item.title) === wanted
            ) || null
        );
    }


    async replaceExamQuestions(examId, transaction) {

        const links = await ExamQuestion.findAll({
            where: { exam_id: examId },
            attributes: ["id", "question_id"],
            transaction
        });

        if (!links.length) return;

        const questionIds = [
            ...new Set(links.map((link) => link.question_id))
        ];

        await ExamQuestion.destroy({
            where: { exam_id: examId },
            transaction
        });

        for (const questionId of questionIds) {

            const stillUsed = await ExamQuestion.count({
                where: { question_id: questionId },
                transaction
            });

            if (stillUsed > 0) continue;

            await QuestionOption.destroy({
                where: { question_id: questionId },
                transaction
            });

            await Question.destroy({
                where: { id: questionId },
                transaction
            });

        }

    }


    // =================================================
    // MODELO .XLSX
    // =================================================

    async buildTemplate() {

        const workbook = new ExcelJS.Workbook();

        workbook.creator = "Admissão MZ";
        workbook.created = new Date();


        const sheet = workbook.addWorksheet("Exames");

        sheet.columns = [
            { header: "Exame", key: "exam", width: 46 },
            { header: "Universidade", key: "university", width: 16 },
            { header: "Disciplina", key: "subject", width: 18 },
            { header: "Ano", key: "year", width: 8 },
            { header: "Questão", key: "question", width: 9 },
            { header: "Enunciado", key: "statement", width: 60 },
            { header: "Opção A", key: "a", width: 24 },
            { header: "Opção B", key: "b", width: 24 },
            { header: "Opção C", key: "c", width: 24 },
            { header: "Opção D", key: "d", width: 24 },
            { header: "Opção E", key: "e", width: 24 },
            { header: "Resposta", key: "answer", width: 10 },
            { header: "Tópico", key: "topic", width: 20 },
            { header: "Explicação", key: "explanation", width: 40 },
            { header: "Dificuldade", key: "difficulty", width: 12 },
            { header: "Pontos", key: "marks", width: 9 },
            { header: "Duração", key: "duration", width: 10 }
        ];


        const headerRow = sheet.getRow(1);

        headerRow.eachCell((cell) => {
            cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
            cell.fill = {
                type: "pattern",
                pattern: "solid",
                fgColor: { argb: "FF1F4E79" }
            };
            cell.alignment = { vertical: "middle" };
        });


        sheet.addRow({
            exam: "Exame de Admissão Matemática 2025",
            university: "UEM",
            subject: "Matemática",
            year: 2025,
            question: 1,
            statement: "Qual é o valor da expressão 2 + 3 × 4?",
            a: "20",
            b: "14",
            c: "10",
            d: "24",
            e: "9",
            answer: "B",
            topic: "Aritmética",
            explanation: "A multiplicação tem prioridade: 3 × 4 = 12; 2 + 12 = 14.",
            difficulty: "easy",
            marks: 1,
            duration: 90
        });

        sheet.addRow({
            exam: "Exame de Admissão Matemática 2025",
            university: "UEM",
            subject: "Matemática",
            year: 2025,
            question: 2,
            statement: "A soma dos ângulos internos de um triângulo é:",
            a: "90°",
            b: "180°",
            c: "270°",
            d: "360°",
            e: "120°",
            answer: "B",
            topic: "Geometria",
            explanation: "Em qualquer triângulo, os ângulos internos somam 180°.",
            difficulty: "easy",
            marks: 1,
            duration: 90
        });


        sheet.views = [{ state: "frozen", ySplit: 1 }];


        const guide = workbook.addWorksheet("Instruções");

        guide.columns = [
            { width: 26 },
            { width: 95 }
        ];

        [
            ["Coluna", "O que preencher"],
            ["Exame", "Título completo do exame. Ex.: \"Exame de Admissão Matemática 2025\". Linhas com o mesmo título (e mesmo ano) formam um único exame."],
            ["Universidade", "Sigla ou nome da universidade (ex.: UEM, UP, ISCISA). Se não existir, é criada."],
            ["Disciplina", "Nome da disciplina (ex.: Matemática, Biologia). Se não existir, é criada."],
            ["Ano", "Ano do exame (ex.: 2025)."],
            ["Questão", "Número da questão no exame. Se ficar vazio, é numerada pela ordem das linhas."],
            ["Enunciado", "Texto completo da questão (obrigatório)."],
            ["Opção A–E", "Texto de cada alínea. Preencha só as que existirem (mínimo duas)."],
            ["Resposta", "Letra da alternativa correta (A–E). Também aceita o texto exato da opção."],
            ["Tópico", "Tema da questão (ex.: Geometria). Se ficar vazio, usa \"Geral\"."],
            ["Explicação", "Resolução/comentário mostrado ao aluno depois de responder (opcional)."],
            ["Dificuldade", "easy, medium ou hard (também aceita fácil/médio/difícil)."],
            ["Pontos", "Cotação da questão (por omissão 1)."],
            ["Duração", "Duração do exame em minutos (aplicada ao exame)."],
            ["", ""],
            ["Nota", "Apague as linhas de exemplo antes de carregar o ficheiro. Cada questão ocupa uma linha; repita o título do exame em todas as linhas desse exame."],
            ["Nota", "Reimportar um exame substitui as questões anteriores desse exame (não duplica)."]
        ].forEach((line, index) => {

            const row = guide.addRow(line);

            if (index === 0) {
                row.font = { bold: true };
            }

        });


        const buffer = await workbook.xlsx.writeBuffer();

        return Buffer.from(buffer);
    }

}


export { findHeaderRow };

export default new ExamExcelImportService();
