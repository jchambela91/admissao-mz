// ============================================================
// CONHECIMENTO DO PROJETO (RAG leve sobre a base de dados)
// ============================================================
// A IA do Admissão MZ não deve responder "de fora": este serviço
// lê a base de dados do projecto e monta um contexto com o que
// existe aqui — universidades, faculdades, cursos, disciplinas,
// exames, questões/alternativas e condições comerciais — para o
// modelo responder apenas com base nesses dados.
//
// Uso:
//   import ProjectKnowledge from "../services/projectKnowledgeService.js";
//   const context = await ProjectKnowledge.buildContext({ message, audience });
//
// audience:
//   "public"  — visitante do site (só exames publicados, sem gabarito)
//   "client"  — aluno com sessão (exames publicados + respostas)
//   "admin"   — administração (tudo, incluindo rascunhos e gabaritos)
// ============================================================

import { Op } from "sequelize";

import sequelize from "../config/database.js";

import {
    University,
    Faculty,
    Course,
    Subject,
    Exam,
    ExamDocument,
    SubscriptionPlan,
    Question,
    QuestionOption,
    Topic
} from "../models/index.js";

import { UNLOCK_PRICES } from "./downloadUnlockService.js";


const CACHE_MS = 5 * 60 * 1000;
const MAX_CONTEXT_CHARS = 15000;

const STOPWORDS = new Set([
    "que", "qual", "quais", "como", "onde", "quando", "porque", "para",
    "com", "sem", "dos", "das", "uma", "uns", "umas", "the", "and",
    "tem", "tens", "ter", "sao", "são", "esta", "está", "estao", "estão",
    "aqui", "isso", "isto", "esse", "essa", "este", "esta", "mais", "menos",
    "sobre", "entre", "depois", "antes", "pode", "podes", "fazer", "existe",
    "existem", "quero", "preciso", "ajuda", "ajudar", "fala", "diz", "me",
    "meu", "minha", "nos", "nas", "pelo", "pela", "ser", "sou", "voce",
    "você", "admissao", "admissão", "admissao mz"
]);


const stripAccents = (value) =>
    String(value || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();


const tokensOf = (text) =>
    stripAccents(text)
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .filter((word) => word.length > 2 && !STOPWORDS.has(word));


const money = (value) =>
    Number(value || 0).toLocaleString("pt-MZ", {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2
    });


const truncate = (value, max) => {
    const text = String(value || "").replace(/\s+/g, " ").trim();
    return text.length > max ? `${text.slice(0, max)}…` : text;
};


class ProjectKnowledgeService {

    constructor() {
        this.cache = null;
        this.cachedAt = 0;
    }


    // ----------------------------------------------
    // AGREGADOS GERAIS (com cache curta)
    // ----------------------------------------------

    async loadCatalogue() {

        const now = Date.now();

        if (this.cache && now - this.cachedAt < CACHE_MS) {
            return this.cache;
        }


        const [universities, faculties, courses, subjects, exams, plans] =
            await Promise.all([
                University.findAll({ order: [["name", "ASC"]] }),
                Faculty.findAll({ order: [["name", "ASC"]] }),
                Course.findAll({ order: [["name", "ASC"]] }),
                Subject.findAll({ order: [["name", "ASC"]] }),
                Exam.findAll({
                    attributes: [
                        "id", "university_id", "subject_id", "title", "year",
                        "exam_type", "status", "catalog_only", "total_questions"
                    ],
                    order: [["year", "DESC"]]
                }),
                SubscriptionPlan.findAll({ where: { active: true } })
            ]);


        const answerKeys = await ExamDocument.findAll({
            where: { document_type: "answer_key" },
            attributes: ["exam_id"]
        });


        // Quantas questões existem por disciplina (tabela de treino).
        const [questionRows] = await sequelize.query(
            "SELECT t.subject_id AS subject_id, COUNT(q.id) AS total " +
            "FROM questions q JOIN topics t ON t.id = q.topic_id " +
            "WHERE q.status = 1 GROUP BY t.subject_id"
        );

        const questionsBySubject = new Map(
            questionRows.map((row) => [Number(row.subject_id), Number(row.total)])
        );

        const withAnswerKey = new Set(answerKeys.map((doc) => doc.exam_id));


        // universidade + disciplina -> resumo
        const groups = new Map();

        for (const exam of exams) {
            const key = `${exam.university_id}-${exam.subject_id}`;
            const entry = groups.get(key) || {
                universityId: exam.university_id,
                subjectId: exam.subject_id,
                years: new Set(),
                published: 0,
                total: 0,
                answerKeys: 0,
                questions: 0
            };

            entry.years.add(exam.year);
            entry.total += 1;
            entry.questions += Number(exam.total_questions || 0);
            if (exam.status === "published") entry.published += 1;
            if (withAnswerKey.has(exam.id)) entry.answerKeys += 1;

            groups.set(key, entry);
        }


        this.cache = {
            universities,
            faculties,
            courses,
            subjects,
            exams,
            plans,
            withAnswerKey,
            groups,
            questionsBySubject
        };

        this.cachedAt = now;

        return this.cache;
    }


    // ----------------------------------------------
    // SECÇÕES DO CONTEXTO
    // ----------------------------------------------

    platformSection({ plans, exams, publishedCount }) {

        const planLines = plans.length
            ? plans
                .map((plan) =>
                    `- ${plan.name}: ${money(plan.amount)} ${plan.currency || "MZN"} ` +
                    `(${plan.duration_days} dias)`)
                .join("\n")
            : "- Planos não carregados na base de dados.";


        return [
            "### PLATAFORMA",
            "Admissão MZ — plataforma moçambicana de preparação para exames de admissão " +
            "(treino com questões, exames resolvidos em PDF e miscelâneas).",
            "Subscrições activas na base de dados:",
            planLines,
            "Desbloqueios de download (validação manual do administrador, válidos até ao " +
            "fim da subscrição):",
            `- Pacote de exames resolvidos por grupo (universidade + disciplina): ` +
            `${UNLOCK_PRICES.solved_exams} MZN`,
            `- Pacote de miscelâneas / perguntas frequentes: ` +
            `${UNLOCK_PRICES.frequent_questions} MZN`,
            `Exames na base: ${exams.length} no total, ${publishedCount} publicados.`
        ].join("\n");
    }


    universitiesSection({ universities, faculties, courses }) {

        const byUniversity = new Map(universities.map((uni) => [uni.id, { faculties: [], courses: [] }]));

        for (const faculty of faculties) {
            byUniversity.get(faculty.university_id)?.faculties.push(faculty.name);
        }

        for (const course of courses) {
            byUniversity.get(course.university_id)?.courses.push(
                course.short_name || course.name
            );
        }


        const lines = universities.map((uni) => {

            const entry = byUniversity.get(uni.id) || { faculties: [], courses: [] };

            const head =
                `- ${uni.short_name || uni.name} — ${uni.name}` +
                (uni.status ? "" : " (inactiva)");

            const facultyLine = entry.faculties.length
                ? `  Faculdades: ${entry.faculties.slice(0, 8).join("; ")}`
                : "  Faculdades: não registadas";

            const courseLine = entry.courses.length
                ? `  Cursos: ${truncate(entry.courses.slice(0, 20).join("; "), 420)}`
                : "  Cursos: não registados";

            return [head, facultyLine, courseLine].join("\n");
        });


        return ["### UNIVERSIDADES, FACULDADES E CURSOS", ...lines].join("\n");
    }


    subjectsSection({ subjects, exams }) {

        const stats = new Map();

        for (const exam of exams) {
            const entry = stats.get(exam.subject_id) || { total: 0, years: new Set() };
            entry.total += 1;
            entry.years.add(exam.year);
            stats.set(exam.subject_id, entry);
        }


        const lines = subjects
            .filter((subject) => stats.has(subject.id))
            .map((subject) => {
                const entry = stats.get(subject.id);
                const years = [...entry.years].sort();
                return `- ${subject.name}: ${entry.total} exame(s), anos de ` +
                    `${years[0]} a ${years[years.length - 1]}`;
            });

        const withoutExams = subjects.filter((subject) => !stats.has(subject.id));

        if (withoutExams.length) {
            lines.push(
                "- Disciplinas sem exames carregados: " +
                withoutExams.map((subject) => subject.name).join("; ")
            );
        }

        return ["### DISCIPLINAS", ...lines].join("\n");
    }


    questionsSection({ subjects, questionsBySubject }) {

        const rows = subjects
            .map((subject) => ({
                name: subject.name,
                total: questionsBySubject.get(subject.id) || 0
            }))
            .filter((row) => row.total > 0)
            .sort((a, b) => b.total - a.total)
            .slice(0, 15)
            .map((row) => `- ${row.name}: ${row.total} questões com alternativas`);

        const granTotal = [...questionsBySubject.values()].reduce((sum, value) => sum + value, 0);

        return [
            "### QUESTÕES NA BASE DE TREINO",
            `Total: ${granTotal} questões com alternativas (respostas incluídas).`,
            ...rows
        ].join("\n");
    }


    catalogueSection({ groups, universities, subjects, exams }, audience) {

        const uniName = new Map(universities.map((uni) => [uni.id, uni.short_name || uni.name]));
        const subjName = new Map(subjects.map((subject) => [subject.id, subject.name]));

        const publishedByGroup = new Map();

        for (const exam of exams) {
            if (exam.status !== "published" && audience !== "admin") continue;
            const key = `${exam.university_id}-${exam.subject_id}`;
            publishedByGroup.set(key, (publishedByGroup.get(key) || 0) + 1);
        }


        const rows = [...groups.values()]
            .filter((group) => publishedByGroup.get(`${group.universityId}-${group.subjectId}`))
            .sort((a, b) =>
                String(uniName.get(a.universityId)).localeCompare(String(uniName.get(b.universityId))) ||
                String(subjName.get(a.subjectId)).localeCompare(String(subjName.get(b.subjectId)))
            )
            .slice(0, 60)
            .map((group) => {

                const years = [...group.years].sort();
                const visible = publishedByGroup.get(`${group.universityId}-${group.subjectId}`);

                // "anos de X a Y" e não "(X–Y)": o modelo lia o
                // intervalo como se fosse o nome de um exame.
                return `- ${uniName.get(group.universityId)} · ${subjName.get(group.subjectId)}: ` +
                    `${visible} exame(s) visíveis, anos de ${years[0]} a ${years[years.length - 1]}, ` +
                    `${group.answerKeys} com gabarito, ${group.questions} questões no total`;
            });


        return [
            "### CATÁLOGO VISÍVEL (universidade · disciplina)",
            rows.length ? rows.join("\n") : "- Sem exames publicados."
        ].join("\n");
    }


    // ----------------------------------------------
    // PESQUISA POR PALAVRAS DA PERGUNTA
    // ----------------------------------------------

    async detailSection({ message, audience, catalogue }) {

        const tokens = tokensOf(message);

        if (!tokens.length) return "";

        const { universities, subjects, courses, exams, withAnswerKey } = catalogue;



        const matchedUniversities = universities.filter((uni) =>
            tokens.some((token) =>
                stripAccents(uni.name).includes(token) ||
                stripAccents(uni.short_name || "").includes(token)
            )
        );

        const matchedSubjects = subjects.filter((subject) =>
            tokens.some((token) => stripAccents(subject.name).includes(token))
        );

        const matchedCourses = courses.filter((course) =>
            tokens.some((token) =>
                stripAccents(course.name).includes(token) ||
                stripAccents(course.short_name || "").includes(token)
            )
        );


        const uniIds = matchedUniversities.map((uni) => uni.id);
        const subjectIds = matchedSubjects.map((subject) => subject.id);


        let examRows = exams.filter((exam) => {

            // Rascunhos e exames inactivos só entram no contexto da
            // administração.
            if (audience !== "admin" && exam.status !== "published") {
                return false;
            }

            // Universidade e disciplina são filtros cumulativos:
            // "exames de Matemática da UEM" não pode devolver
            // História só porque é da UEM.
            if (uniIds.length && !uniIds.includes(exam.university_id)) return false;
            if (subjectIds.length && !subjectIds.includes(exam.subject_id)) return false;

            if (uniIds.length || subjectIds.length) return true;

            // Sem universidade nem disciplina reconhecidas: procura
            // no título pelos termos da pergunta.
            return tokens.some((token) => stripAccents(exam.title).includes(token));
        });


        examRows = examRows.slice(0, 14);


        const uniName = new Map(universities.map((uni) => [uni.id, uni.short_name || uni.name]));
        const subjName = new Map(subjects.map((subject) => [subject.id, subject.name]));


        const lines = [];

        if (matchedCourses.length) {

            const names = [...new Set(matchedCourses.map((course) =>
                `${course.name}${course.short_name ? ` (${course.short_name})` : ""}`
            ))];

            lines.push(`Cursos encontrados: ${names.slice(0, 20).join("; ")}`);
        }


        if (examRows.length) {
            lines.push("Exames encontrados na base:");

            for (const exam of examRows) {
                lines.push(
                    `- ${exam.title} — ${uniName.get(exam.university_id)} · ${subjName.get(exam.subject_id)}, ` +
                    `${exam.year}, tipo ${exam.exam_type}, estado ${exam.status}, ` +
                    `${exam.total_questions} questões, gabarito ${withAnswerKey.has(exam.id) ? "disponível" : "não disponível"}`
                );
            }
        }


        // Questões e alternativas relacionadas (respostas só para
        // aluno autenticado ou administração).
        const wantsQuestions = /quest|exemplo|alternativ|respost|gabarito|exerc/.test(
            stripAccents(message)
        );

        if ((matchedSubjects.length || wantsQuestions) && audience !== "public") {

            // Filtra na própria consulta: pegar as N questões mais
            // recentes e filtrar depois devolvia zero para disciplinas
            // cujas questões não estão entre as mais recentes.
            const topicInclude = {
                model: Topic,
                as: "topic",
                attributes: ["id", "name", "subject_id"],
                required: subjectIds.length > 0
            };

            if (subjectIds.length) {
                topicInclude.where = { subject_id: { [Op.in]: subjectIds } };
            }

            const related = await Question.findAll({
                where: { status: true },
                include: [
                    { model: QuestionOption, as: "options", required: false },
                    topicInclude
                ],
                limit: 3,
                order: [["id", "DESC"]]
            });

            const subjectNames = new Map(subjects.map((subject) => [subject.id, subject.name]));

            if (related.length) {
                lines.push("Exemplos de questões com alternativas na base:");

                for (const question of related) {

                    const options = (question.options || [])
                        .sort((a, b) => a.option_letter.localeCompare(b.option_letter))
                        .map((option) =>
                            `   ${option.option_letter}. ${truncate(option.option_text, 90)}` +
                            (option.is_correct ? " [correcta]" : "")
                        );

                    const origin = [
                        subjectNames.get(Number(question.topic?.subject_id)),
                        question.topic?.name
                    ].filter(Boolean).join(" · ");

                    lines.push(
                        `- ${truncate(question.statement, 150)}` +
                        (origin ? ` (${origin})` : "") +
                        (options.length ? `\n${options.join("\n")}` : "")
                    );
                }
            }
        }


        return lines.length
            ? ["### DADOS RELACIONADOS COM A PERGUNTA", ...lines].join("\n")
            : "";
    }


    // ----------------------------------------------
    // CONTEXTO COMPLETO
    // ----------------------------------------------

    async buildContext({ message = "", audience = "public" } = {}) {

        const catalogue = await this.loadCatalogue();

        const publishedCount = catalogue.exams.filter((exam) => exam.status === "published").length;

        /*
         * Ordem de prioridade: primeiro o que a pergunta pede
         * (detalhe), depois o retrato geral. Sem isto o detalhe
         * ficava no fim e era cortado pelo limite de caracteres.
         */
        const detail = await this.detailSection({ message, audience, catalogue });

        const sections = [
            this.platformSection({
                plans: catalogue.plans,
                exams: catalogue.exams,
                publishedCount
            }),
            detail,
            this.universitiesSection(catalogue),
            this.subjectsSection(catalogue),
            this.questionsSection(catalogue),
            this.catalogueSection(catalogue, audience)
        ].filter(Boolean);


        let context = "";

        for (const section of sections) {

            const separator = context ? "\n\n" : "";
            const room = MAX_CONTEXT_CHARS - context.length - separator.length;

            // Menos de 200 caracteres de espaço já não dá uma
            // secção útil: paramos aqui.
            if (room < 200) break;

            context += separator + (
                section.length > room
                    ? `${section.slice(0, room)}\n[…secção cortada]`
                    : section
            );
        }

        return context;
    }
}


export default new ProjectKnowledgeService();
