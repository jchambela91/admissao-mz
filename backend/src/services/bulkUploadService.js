import fs from "fs";
import path from "path";import {
    Exam,
    ExamDocument,
    ExamExtractionJob,
    ExamQuestion,
    ExtractedQuestion,
    ExtractedQuestionOption,
    Subject,
    Topic
} from "../models/index.js";

import PdfExtractionService
    from "./pdfExtractionService.js";
import ExamExtractionService
    from "./examExtractionService.js";
import ExamService from "./examService.js";
import ExtractedQuestionService
    from "./extractedQuestionService.js";
import {
    readBrochure,
    applySectionToQuestions,
    findDiscipline,
    findVariant
} from "./brochureAnswerService.js";

// =====================================================
// UPLOAD EM MASSA DE EXAMES
//
// Uma página só, dois depósitos:
//   - 20 a 30 PDFs de ENUNCIADOS  -> cria os exames
//     pela capa (disciplina, ano, variante, duração,
//     nº de questões) e corre a extração em fila;
//   - 2 a 3 BROCHURAS de respostas -> detecta as
//     secções automaticamente (disciplina + ano +
//     variante) e aplica as respostas às questões
//     extraídas (mesma lógica de apply_brochure_answers).
//
// O lote é processado EM SEGUNDO PLANO; o frontend
// consulta GET /bulk-upload/batches/:id até "completed".
// =====================================================

// -------------------------------------------------
// LOTES EM MEMÓRIA (progresso da sessão actual)
// -------------------------------------------------

const batches = new Map();

const MAX_BATCHES = 20;

const newBatch = (kind, items) => {

    const id = `bulk-${Date.now()}-${Math.round(Math.random() * 1E6)}`;

    const batch = {
        id,
        kind,                       // "exams" | "brochures"
        status: "processing",       // processing|completed|failed
        total: items.length,
        done: 0,
        createdAt: new Date(),
        finishedAt: null,
        message: "",
        // Publicação em segundo plano (a aprovação de
        // ~50 questões/exame é demorada — I/O de disco —
        // por isso não bloqueia o HTTP; o frontend faz
        // poll de publish.* igual a status/done).
        publish: {
            status: "idle",         // idle|processing|completed|failed
            done: 0,
            total: 0,
            message: ""
        },
        items: items.map((file) => ({
            file_name: file.originalname,
            status: "queued",       // queued|processing|done|failed
            subject: null,
            year: null,
            variant: null,
            exam_id: null,
            exam_title: null,
            questions: 0,
            answers: 0,
            applied: 0,
            approved: 0,            // questões já aprovadas
            published: false,       // exame publicado?
            no_answer: [],
            error: null
        }))
    };

    batches.set(id, batch);

    // Só os lotes mais recentes ficam consultáveis.
    if (batches.size > MAX_BATCHES) {
        const oldest = batches.keys().next().value;
        batches.delete(oldest);
    }

    return batch;
};

export const getBatch = (id) => batches.get(id) ?? null;

export const listBatches = () =>
    [...batches.values()]
        .sort((a, b) => b.createdAt -a.createdAt)
        .slice(0, 10);

// -------------------------------------------------
// CAPA DO ENUNCIADO -> DISCIPLINA / ANO / VARIANTE
//
// Formato real da capa UEM:
//   Disciplina: Matemática - I  Nº Questões: 60
//   Duração: 120 minutos
//   Ano: 2020
// Fallback: o nome do ficheiro ("Fisica_2017.pdf").
// -------------------------------------------------

const readCover = async (filePath) => {

    const { text } =
        await PdfExtractionService.readPdf(filePath);

    const head = (text || "").slice(0, 4000);

    // Disciplina (com variante opcional "Matemática - I")
    const discMatch = head.match(
        /disciplina\s*:\s*([^\n]{1,60}?)(?=\s*N[ºo°]\s*Quest|\s*\n)/i
    );

    let subjectText =
        discMatch ? discMatch[1].trim() : null;

    // "Nº Questões: 60" (a capa pode partir a linha)
    const questionsMatch = head.match(
        /N[ºo°]\s*Quest[õo][ẽe]s?\s*:\s*(\d{1,3})/i
    );

    const totalQuestions = questionsMatch
        ? Number(questionsMatch[1])
        : null;

    // Duração: "Duração: 120 minutos" (tolerante a
    // mojibake, igual a set_exam_duration_marks)
    const durationMatch = head.match(
        /dura[^0-9]{0,40}?(\d{2,3})\s*minuto/i
    );

    const duration = durationMatch
        ? Number(durationMatch[1])
        : null;

    // Ano: "Ano: 2020"
    const yearMatch = head.match(
        /ano\s*:\s*((?:19|20)\d{2})/i
    );

    const year = yearMatch
        ? Number(yearMatch[1])
        : null;

    // Variante da disciplina ("Matemática - I")
    let variant = null;

    if (subjectText) {
        variant = findVariant(subjectText);

        const discipline =
            findDiscipline(subjectText);

        subjectText = discipline
            ? discipline
            : subjectText;
    }

    return {
        text,
        head,
        subjectText,
        totalQuestions,
        duration,
        year,
        variant
    };
};

// Nome do ficheiro -> disciplina/ano/variante.
// "Matematica_2020_A.pdf" -> matematica / 2020 / I
const fromFileName = (originalName) => {

    const base = originalName
        .replace(/\.pdf$/i, "")
        .replace(/[^A-Za-zÀ-ÿ0-9]+/g, " ");

    const discipline = findDiscipline(base);

    const yearMatch =
        base.match(/(?:19|20)\d{2}/);

    const letterMatch =
        base.match(/\b([ABCD])\b(?!\w)/);

    const romanMatch =
        base.match(/\b(IV|III|II|I)\b/);

    let variant = null;

    if (letterMatch) {
        variant = {
            a: "I", b: "II", c: "III", d: "IV"
        }[letterMatch[1].toLowerCase()];
    } else if (romanMatch) {
        variant = romanMatch[1];
    }

    return {
        discipline,
        year: yearMatch ? Number(yearMatch[0]) : null,
        variant
    };
};

// -------------------------------------------------
// MAPA DE DISCIPLINAS (nome normalizado -> subject)
//
// As disciplinas gerais são as que o aluno pesquisa:
// Matemática=1, Física=2, Biologia=33, Química=34.
// Escolhe-se o subject cujo nome é IGUAL à disciplina
// detectada (sem sufixo -I/-II), senão o primeiro que
// comece pelo nome.
// -------------------------------------------------

const loadSubjectMap = async () => {

    const subjects = await Subject.findAll({
        attributes: ["id", "name"]
    });

    const map = new Map();

    for (const subject of subjects) {

        const key = findDiscipline(subject.name);

        if (!key) {
            continue;
        }

        const exact =
            subject.name
                .normalize("NFD")
                .replace(/[\u0300-\u036f]/g, "")
                .trim()
                .toLowerCase() === key;

        const existing = map.get(key);

        if (!existing || (exact && !existing.exact)) {
            map.set(key, {
                id: subject.id,
                name: subject.name,
                exact
            });
        }
    }

    return map;
};

// -------------------------------------------------
// TÍTULO DO EXAME (mesma convenção do import anterior)
// "Exame de Admissão UEM — Matemática I 2020"
// -------------------------------------------------

const buildTitle = (subjectName, variant, year) => {

    const proper = subjectName
        ? subjectName[0].toUpperCase() + subjectName.slice(1)
        : "Disciplina?";

    return (
        `Exame de Admissão UEM — ${proper}` +
        `${variant ? " " + variant : ""} ${year}`
    );
};

// -------------------------------------------------
// PROCESSAR UM ENUNCIADO (1 ficheiro)
// -------------------------------------------------

const processExamFile = async (file, item, subjectMap) => {

    const cover = await readCover(file.path);

    let discipline =
        cover.subjectText &&
        findDiscipline(cover.subjectText);

    let year = cover.year;
    let variant = cover.variant;

    // Fallback: nome do ficheiro (PDFs digitalizados
    // sem camada de texto, ex. 2017).
    const fallback = fromFileName(file.originalname);

    discipline = discipline ?? fallback.discipline;
    year = year ?? fallback.year;
    variant = variant ?? fallback.variant;

    item.subject = discipline;
    item.year = year;
    item.variant = variant;

    if (!discipline) {
        throw new Error(
            "Disciplina não reconhecida na capa nem no " +
            "nome do ficheiro. Renomeie, ex.: Fisica_2019.pdf"
        );
    }

    if (!year) {
        throw new Error(
            "Ano não reconhecido na capa nem no nome do " +
            "ficheiro."
        );
    }

    const subject = subjectMap.get(discipline);

    if (!subject) {
        throw new Error(
            `Disciplina "${discipline}" não existe na BD ` +
            "(gestão de disciplinas)."
        );
    }

    const title = buildTitle(subject.name, variant, year);

    // ------------------------------------------
    // CRIAR (ou reaproveitar) O EXAME
    // ------------------------------------------

    const [exam, created] = await Exam.findOrCreate({
        where: { title },
        defaults: {
            university_id: 1,
            subject_id: subject.id,
            title,
            year,
            exam_type: "admission",
            total_questions: cover.totalQuestions ?? 0,
            duration_minutes: cover.duration,
            status: "draft"
        }
    });

    item.exam_id = exam.id;
    item.exam_title = exam.title;

    if (!created && exam.total_questions > 0) {
        // Exame já processado: não se refaz a extração
        // (idempotente). O admin pode forçar pela página
        // de Documentos de exames.
        const existing = await ExtractedQuestion.count({
            where: { exam_id: exam.id }
        });

        if (existing > 0) {
            item.questions = existing;
            item.status = "done";
            item.message =
                `já existia (${existing} questões)`;

            // Estado de publicação/aprovação para o
            // admin ver de imediato (exame reaproveitado).
            item.approved = await ExamQuestion.count({
                where: { exam_id: exam.id }
            });
            item.published = exam.status === "published";

            return;
        }
    }

    // ------------------------------------------
    // DOCUMENTO DE ENUNCIADO
    // ------------------------------------------

    let document = await ExamDocument.findOne({
        where: {
            exam_id: exam.id,
            document_type: "exam"
        },
        order: [["id", "DESC"]]
    });

    if (!document) {

        document = await ExamDocument.create({
            exam_id: exam.id,
            file_name: file.filename,
            original_name: file.originalname,
            file_path: file.path,
            file_type: file.mimetype || "application/pdf",
            file_size: file.size,
            document_type: "exam",
            status: "uploaded"
        });
    }

    // ------------------------------------------
    // EXTRAÇÃO (em processo, sequentially — a fila
    // do lote já garante serialização)
    // ------------------------------------------

    const stale = await ExamExtractionJob.findOne({
        where: {
            exam_document_id: document.id,
            status: ["pending", "processing"]
        }
    });

    if (stale) {
        await stale.update({
            status: "failed",
            error_message: "novo lote: job antigo cancelado"
        });
    }

    const job = await ExamExtractionJob.create({
        exam_document_id: document.id,
        status: "processing",
        processed_pages: 0,
        total_questions: 0,
        started_at: new Date()
    });

    let total;

    try {

        total = await ExamExtractionService.runExtraction(
            job, exam, document
        );

        await job.update({
            status: "completed",
            total_questions: total,
            completed_at: new Date()
        });

    } catch (error) {

        await job.update({
            status: "failed",
            error_message: error.message,
            completed_at: new Date()
        });

        await document.update({ status: "failed" });
        await exam.update({ status: "draft" });

        throw error;
    }

    // Duração/cotação: 1 ponto por questão (mesma
    // convenção do exame 5).
    await exam.update({
        status: "processing",
        total_questions: total,
        duration_minutes:
            exam.duration_minutes ?? cover.duration ?? null,
        total_marks:
            exam.total_marks && Number(exam.total_marks) > 0
                ? exam.total_marks
                : total
    });

    item.questions = total;
    item.status = "done";

    // Extraído agora: nada aprovado ainda (a aprovação
    // é manual e exige tópico por questão).
    item.approved = 0;
    item.published = false;
};

// -------------------------------------------------
// PROCESSAR UMA BROCHURA (1 ficheiro)
//
// Detecta as secções, encontra o exame correspondente
// por (disciplina, ano, variante) e aplica as respostas
// às questões extraídas.
// -------------------------------------------------

const findExamForSection = async (
    section,
    subjectMap,
    cache
) => {

    if (!section.subject || !section.year) {
        return null;
    }

    const subject = subjectMap.get(section.subject);

    if (!subject) {
        return null;
    }

    // Cache por disciplina (uma brochura pode conter
    // cabeçalhos de disciplinas diferentes).
    cache.examsBySubject = cache.examsBySubject ?? {};

    if (!cache.examsBySubject[subject.id]) {
        cache.examsBySubject[subject.id] =
            await Exam.findAll({
                where: { subject_id: subject.id },
                order: [["id", "ASC"]]
            });
    }

    const sameYear = cache.examsBySubject[subject.id].filter(
        (exam) => exam.year === section.year
    );

    if (sameYear.length === 0) {
        return null;
    }

    if (sameYear.length === 1) {
        return sameYear[0];
    }

    // Vários exames do mesmo ano: usar a variante
    // ("Matemática I 2020" vs "Matemática II 2020").
    if (section.variant) {

        const wanted =
            section.variant.toUpperCase();

        const hit = sameYear.find((exam) => {

            const v = findVariant(
                exam.title.replace(/^.*?—\s*/, "")
            );

            return v === wanted;
        });

        if (hit) {
            return hit;
        }
    }

    return sameYear[0];
};

const processBrochureFile = async (file, subjectMap) => {

    const { lines, sections } =
        await readBrochure(file.path, file.originalname);

    if (sections.length === 0) {
        throw new Error(
            "Nenhuma secção de exame detectada na brochura " +
            "(cabeçalhos com disciplina/ano)."
        );
    }

    // cache de exames por disciplina
    const cache = {};

    const results = [];

    for (const section of sections) {

        const item = {
            file_name: file.originalname,
            section_label: section.label,
            status: "processing",
            subject: section.subject,
            year: section.year,
            variant: section.variant,
            exam_id: null,
            exam_title: null,
            questions: 0,
            answers: 0,
            applied: 0,
            no_answer: [],
            error: null
        };

        results.push(item);

        const exam = await findExamForSection(
            section, subjectMap, cache
        );

        if (!exam) {
            item.status = "failed";
            item.error =
                `sem exame correspondente na BD ` +
                `(${section.label})`;
            continue;
        }

        item.exam_id = exam.id;
        item.exam_title = exam.title;

        const questions =
            await ExtractedQuestion.findAll({
                where: { exam_id: exam.id },
                include: [{
                    model: ExtractedQuestionOption,
                    as: "options"
                }],
                order: [["question_number", "ASC"]]
            });

        item.questions = questions.length;

        if (questions.length === 0) {
            item.status = "failed";
            item.error =
                "o exame ainda não tem questões extraídas";
            continue;
        }

        const outcome = applySectionToQuestions(
            lines, section, questions
        );

        for (const question of questions) {
            for (const option of question.options) {
                if (option.changed()) {
                    await option.save();
                }
            }
        }

        item.answers = Object.keys(outcome.answers).length;
        item.applied = outcome.applied;
        item.no_answer = outcome.noAnswer.slice(0, 20);
        item.status = "done";
    }

    return results;
};

// -------------------------------------------------
// LOTE — PONTO DE ENTRADA
// -------------------------------------------------

export const startExamBatch = (files) => {

    const batch = newBatch("exams", files);

    setImmediate(async () => {

        const subjectMap = await loadSubjectMap();

        for (let i = 0; i < files.length; i++) {

            const item = batch.items[i];
            item.status = "processing";
            batch.message =
                `A processar ${i + 1}/${files.length}: ` +
                `${item.file_name}`;

            try {
                await processExamFile(
                    files[i], item, subjectMap
                );
            } catch (error) {
                item.status = "failed";
                item.error = error.message;
            }

            batch.done = i + 1;
        }

        batch.status = "completed";
        batch.finishedAt = new Date();
        batch.message = "Lote concluído.";
    });

    return batch;
};

export const startBrochureBatch = (files) => {

    const batch = newBatch("brochures", []);

    setImmediate(async () => {

        const subjectMap = await loadSubjectMap();

        for (let i = 0; i < files.length; i++) {

            batch.message =
                `A analisar brochura ${i + 1}/${files.length}: ` +
                `${files[i].originalname}`;

            const header = {
                file_name: files[i].originalname,
                status: "processing",
                subject: null,
                year: null,
                variant: null,
                exam_id: null,
                exam_title: null,
                questions: 0,
                answers: 0,
                applied: 0,
                no_answer: [],
                error: null
            };

            batch.items.push(header);
            batch.total = batch.items.length;

            try {

                const results =
                    await processBrochureFile(
                        files[i], subjectMap
                    );

                // Cada secção detectada vira um item
                // próprio na tabela de progresso.
                for (const result of results) {
                    batch.items.push(result);
                    batch.total = batch.items.length;
                }

                header.status = "done";
                header.applied =
                    results.reduce(
                        (sum, r) => sum + (r.applied || 0),
                        0
                    );

            } catch (error) {
                header.status = "failed";
                header.error = error.message;
            }

            batch.done = batch.items.filter(
                (item) => item.status !== "queued" &&
                    item.status !== "processing"
            ).length;
        }

        batch.status = "completed";
        batch.finishedAt = new Date();
        batch.message = "Brochuras processadas.";
    });

    return batch;
};

// -------------------------------------------------
// PUBLICAR EXAMES DO LOTE
//
// Para cada exame concluído:
//   1. cria (ou reutiliza) um TÓPICO com o nome do
//      exame, sem o prefixo "Exame de Admissão UEM —"
//      (ex.: "Matemática II 2020", "História 2019");
//   2. atribui esse tópico às questões pendentes;
//   3. APROVA cada questão automaticamente (mesma
//      lógica da página de revisão: cria a questão
//      oficial e liga-a ao exame);
//   4. PUBLICA o exame.
//
// As questões sem alternativa correcta marcada (ex.:
// sem resposta na brochura) NÃO podem ser aprovadas —
// são contadas e reportadas para revisão manual.
// -------------------------------------------------

// "Exame de Admissão UEM — Matemática II 2020"
//      -> "Matemática II 2020"
const examTopicName = (title) => {
    const idx = (title || "").indexOf("—");
    const name =
        idx >= 0
            ? title.slice(idx + 1).trim()
            : (title || "").trim();

    return name || (title || "").trim();
};

const slugify = (text) =>
    (text || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");

// Tópico com o nome do exame, na disciplina do exame.
// Reutiliza se já existir (mesma disciplina + slug).
const ensureExamTopic = async (exam) => {

    const name = examTopicName(exam.title);
    const slug = slugify(name);

    const existing = await Topic.findOne({
        where: {
            subject_id: exam.subject_id,
            slug
        }
    });

    if (existing) {
        return existing;
    }

    return await Topic.create({
        subject_id: exam.subject_id,
        name,
        slug,
        status: true
    });
};

// Aprova automaticamente todas as questões pendentes
// de um exame, depois de lhes atribuir o tópico.
// Devolve { approved, skipped, noAnswer }.
const autoApproveExam = async (exam) => {

    const topic = await ensureExamTopic(exam);

    const pending = await ExtractedQuestion.findAll({
        where: {
            exam_id: exam.id,
            status: "pending"
        },
        include: [{
            model: ExtractedQuestionOption,
            as: "options"
        }],
        order: [["question_number", "ASC"]]
    });

    let approved = 0;
    let noAnswer = 0;

    for (const question of pending) {

        // Tópico obrigatório para aprovar.
        if (question.topic_id !== topic.id) {
            await question.update({ topic_id: topic.id });
        }

        const correct = question.options.filter(
            (option) => option.is_correct === true
        );

        // Sem resposta marcada (ex.: brochura não tinha)
        // não é aprovável — fica para revisão manual.
        if (correct.length !== 1) {
            noAnswer++;
            continue;
        }

        try {
            await ExtractedQuestionService.approve(
                question.id
            );
            approved++;
        } catch (error) {
            // Ex.: numeração duplicada. Não se paragem o
            // lote — conta e continua.
            console.warn(
                `Aprovação automática falhou (exame ${exam.id}, ` +
                `questão ${question.question_number}): ` +
                error.message
            );
        }
    }

    return { approved, noAnswer };
};

export const publishBatch = async (batchId) => {

    const batch = batches.get(batchId);

    if (!batch) {
        return null;
    }

    // Já está a publicar? Não se lança duas vezes.
    if (batch.publish.status === "processing") {
        return batch;
    }

    // Exames distintos concluídos deste lote.
    const examIds = [
        ...new Set(
            batch.items
                .filter(
                    (item) =>
                        item.exam_id &&
                        item.status === "done"
                )
                .map((item) => item.exam_id)
        )
    ];

    if (examIds.length === 0) {
        batch.publish.status = "completed";
        batch.publish.total = 0;
        batch.publish.message =
            "Nenhum exame concluído para publicar.";
        return batch;
    }

    // ==================================================
    // CORRE EM SEGUNDO PLANO
    //
    // A aprovação de ~50 questões/exame faz ~13 queries
    // por questão (I/O de disco lento neste ambiente),
    // por isso um lote grande demora minutos. Em vez de
    // bloquear o HTTP (timeout), lança-se aqui e o
    // frontend faz poll de GET /batches/:id lendo
    // publish.status / publish.done / publish.total.
    // ==================================================

    batch.publish.status = "processing";
    batch.publish.total = examIds.length;
    batch.publish.done = 0;
    batch.publish.message = "A publicar...";
    batch.publish.results = [];

    setImmediate(async () => {

        for (let i = 0; i < examIds.length; i++) {

            const examId = examIds[i];

            batch.publish.message =
                `A publicar ${i + 1}/${examIds.length}: ` +
                `tópico + aprovação + publicação...`;

            try {

                const exam = await Exam.findByPk(examId);

                if (!exam) {
                    throw new Error("Exame não encontrado");
                }

                // 1+2+3: tópico com o nome do exame +
                // aprovação automática das pendentes.
                const { approved: autoApproved, noAnswer } =
                    await autoApproveExam(exam);

                // 4: publicar (mesma validação do botão
                // individual da página de Exames).
                const published =
                    await ExamService.publish(examId);

                const approved = await ExamQuestion.count({
                    where: { exam_id: examId }
                });

                // Reflectir nos itens do lote.
                for (const item of batch.items) {
                    if (item.exam_id === examId) {
                        item.published = true;
                        item.approved = approved;
                    }
                }

                batch.publish.results.push({
                    exam_id: examId,
                    title: published.title,
                    ok: true,
                    approved,
                    auto_approved: autoApproved,
                    pending_review: noAnswer,
                    warning:
                        noAnswer > 0
                            ? `${noAnswer} questão(ões) sem alternativa correcta ficaram por rever (brochura sem resposta).`
                            : null
                });

            } catch (error) {

                batch.publish.results.push({
                    exam_id: examId,
                    title:
                        batch.items.find(
                            (item) => item.exam_id === examId
                        )?.exam_title ?? null,
                    ok: false,
                    approved: 0,
                    auto_approved: 0,
                    pending_review: 0,
                    error: error.message
                });
            }

            batch.publish.done = i + 1;
        }

        // Resumo final.
        const ok = batch.publish.results.filter(
            (r) => r.ok
        ).length;
        const autoApproved = batch.publish.results.reduce(
            (sum, r) => sum + (r.auto_approved || 0), 0
        );
        const pending = batch.publish.results.reduce(
            (sum, r) => sum + (r.pending_review || 0), 0
        );
        const failed =
            batch.publish.results.length - ok;

        batch.publish.status = "completed";
        batch.publish.message =
            `${ok} exame(s) publicado(s), ` +
            `${autoApproved} questão(ões) aprovadas` +
            (failed ? `, ${failed} falha(s)` : "") +
            (pending
                ? `, ${pending} por rever.`
                : ".");
    });

    return batch;
};
