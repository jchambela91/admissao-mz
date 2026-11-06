// =====================================================
// IMPORTAÇÃO — EXAMES DE ENSINO SUPERIOR DO PASSEI!
//
// Lê a lista pública de exames, o detalhe de cada exame
// (enunciados + opções) e o guia de correcção (PDF, que
// contém as respostas). Cria/actualiza exames, questões,
// opções e a resposta correcta na base de dados do
// ADMISSÃO MZ.
//
// Requer o token da conta Passei! (que tem acesso ao
// guia) na variável de ambiente PASSEI_TOKEN:
//
//   PASSEI_TOKEN=... node scripts/import_passei_higher_ed.mjs
//
// Opções:
//   --limit=N          processa apenas N exames
//   --exam=ID          processa apenas um exame Passei
//   --dry-run          não escreve na base de dados
//   --force            reimporta exames que já tenham questões
//   --without-guide    importa só enunciados/opções, sem gabarito
//                      (os exames ficam em revisão até receberem respostas)
//
// É idempotente: exames já importados são ignorados;
// rascunhos locais sem questões são preenchidos.
// =====================================================

import "dotenv/config";
import fs from "fs";
import path from "path";
import {
    sequelize,
    Exam,
    ExamQuestion,
    Question,
    QuestionOption,
    Subject,
    Topic,
    University
} from "../src/models/index.js";
import PdfExtractionService from "../src/services/pdfExtractionService.js";

const API = "https://api.passei.academy/api";
const TOKEN = String(process.env.PASSEI_TOKEN || "").trim();

const LIMIT = Number(
    (process.argv.find((arg) => arg.startsWith("--limit=")) || "").split("=")[1]
) || 0;

const ONLY_EXAM = Number(
    (process.argv.find((arg) => arg.startsWith("--exam=")) || "").split("=")[1]
) || 0;

const DRY_RUN = process.argv.includes("--dry-run");
const FORCE = process.argv.includes("--force");
const WITHOUT_GUIDE = process.argv.includes("--without-guide");

const CACHE_DIR = path.resolve(".scratch/passei_import");
const GUIDE_DIR = path.resolve(".scratch/passei_guias");

for (const dir of [CACHE_DIR, GUIDE_DIR]) {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

// ---------------------------------------------
// HELPERS
// ---------------------------------------------

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const slugify = (value) =>
    String(value || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");

const normalize = (value) =>
    String(value || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, " ")
        .trim();

const ROMAN = ["I", "II", "III", "IV", "V"];

// "Matemática I" -> "Matemática-I"; "Biologia" -> "Biologia"
const subjectName = (discipline) => {
    const value = String(discipline || "").trim();
    const match = value.match(/^(.*?)\s+(I|II|III|IV|V)$/);

    if (!match) return value;

    if (!ROMAN.includes(match[2])) return value;

    return `${match[1].trim()}-${match[2]}`;
};

const subjectAliases = {
    "inquérito": "Inquérito Sociolinguístico",
    "inquerito": "Inquérito Sociolinguístico"
};

const universityNames = {
    UEM: "universidade-eduardo-mondlhane",
    UP: "universidade-pedagogica",
    ACIPOL: "academia-de-ciencias-policiais",
    "Academia Militar": "academia-militar",
    CFJJ: "centro-de-formacao-juridica-e-judiciaria",
    "Escola Náutica": "escola-nautica-de-mocambique",
    ISCAM: "instituto-superior-de-ciencias-e-administracao",
    ISCISA: "instituto-superior-de-ciencias-de-saude",
    UJC: "universidade-joaquim-chissano"
};

const fetchJson = async (url) => {
    const response = await fetch(url, {
        headers: { Accept: "application/json" }
    });

    if (!response.ok) {
        throw new Error(
            `GET ${url} -> ${response.status} ${response.statusText}`
        );
    }

    return await response.json();
};

const fetchGuide = async (examId) => {
    if (!TOKEN) {
        throw new Error("Falta a variável PASSEI_TOKEN");
    }

    const cachePath = path.join(GUIDE_DIR, `guia-${examId}.pdf`);

    if (fs.existsSync(cachePath) && fs.statSync(cachePath).size > 5000) {
        return cachePath;
    }

    const response = await fetch(`${API}/exames/${examId}/pdf-guia`, {
        headers: {
            Accept: "application/pdf",
            Authorization: `Bearer ${TOKEN}`
        }
    });

    if (!response.ok) {
        throw new Error(
            `Guia ${examId} -> ${response.status} ${response.statusText}`
        );
    }

    const buffer = Buffer.from(await response.arrayBuffer());
    fs.writeFileSync(cachePath, buffer);

    return cachePath;
};

// ---------------------------------------------
// GABARITO (PDF)
// ---------------------------------------------

const parseGuide = (text) => {
    const answers = new Map();
    const explanations = new Map();

    const matches = [...text.matchAll(/^\s*(\d{1,3})\s*\.\s/gm)];
    const blocks = matches.map((match, index) => {
        const start = match.index;
        const end = index + 1 < matches.length
            ? matches[index + 1].index
            : text.length;

        return {
            number: Number(match[1]),
            text: text.slice(start, end)
        };
    });

    for (const block of blocks) {
        const letters = [
            ...block.text.matchAll(/\[CORRECTA\]\s*([A-E])/gi)
        ].map((match) => match[1].toUpperCase());

        if (!letters.length) continue;

        answers.set(block.number, [...new Set(letters)]);

        const explanation = block.text.match(
            /Explica[çc][ãa]o:\s*([\s\S]*?)(?:\n\s*Resposta sugerida|\n\s*\d{1,3}\s*\.\s|$)/i
        );

        if (explanation?.[1]) {
            explanations.set(
                block.number,
                explanation[1].trim().slice(0, 4000)
            );
        }
    }

    return { answers, explanations };
};

// ---------------------------------------------
// CRIAR / REUTILIZAR DISCIPLINA
// ---------------------------------------------

const subjectCache = new Map();

const getSubject = async (discipline) => {
    const name = subjectName(
        subjectAliases[String(discipline || "").trim().toLowerCase()] ||
        discipline
    );

    if (subjectCache.has(name)) return subjectCache.get(name);

    const slug = slugify(name);

    let subject = await Subject.findOne({ where: { name } });

    if (!subject) {
        subject = await Subject.findOne({ where: { slug } });
    }

    if (!subject) {
        subject = await Subject.create({
            name,
            slug,
            description: null,
            status: true
        });
        console.log(`   + disciplina ${name}`);
    }

    subjectCache.set(name, subject);
    return subject;
};

// ---------------------------------------------
// TÓPICO
// ---------------------------------------------

const getTopic = async (subject, university, year) => {
    const name = `${subject.name} ${year} — ${university.short_name || university.name}`;
    const slug = slugify(name);

    try {
        const [topic] = await Topic.findOrCreate({
            where: { slug },
            defaults: {
                subject_id: subject.id,
                name,
                slug,
                description: null,
                status: true
            }
        });

        return topic;
    } catch (error) {
        // Corrida entre workers: outro worker criou o
        // mesmo tópico entretanto.
        const topic = await Topic.findOne({ where: { slug } });
        if (topic) return topic;
        throw error;
    }
};

// ---------------------------------------------
// PROCESSAR UM EXAME
// ---------------------------------------------

const results = [];

const processExam = async (item, university) => {
    const label = `${item.faculdade} · ${item.disciplina} ${item.ano}`;
    console.log(`\n=== ${label} (passei #${item.id})`);

    const detail = await fetchJson(`${API}/exames/${item.id}`);

    if (!Array.isArray(detail.perguntas) || detail.perguntas.length === 0) {
        console.log("   sem questões no detalhe — saltado");
        results.push({ label, error: "sem questões" });
        return;
    }

    let answers = new Map();
    let explanations = new Map();

    if (!WITHOUT_GUIDE) {
        const guidePath = await fetchGuide(item.id);
        const pdf = await PdfExtractionService.readPdf(guidePath);
        const guide = parseGuide(pdf.text);
        answers = guide.answers;
        explanations = guide.explanations;

        console.log(
            `   ${detail.perguntas.length} questões, ${answers.size} respostas no guia`
        );

        if (!answers.size) {
            results.push({ label, error: "guia sem respostas" });
            return;
        }
    } else {
        console.log(
            `   ${detail.perguntas.length} questões (sem gabarito)`
        );
    }

    const valid = detail.perguntas.filter((question) => {
        if (WITHOUT_GUIDE) {
            return Object.values(question.opcoes || {}).some(
                (text) => String(text || "").trim()
            );
        }

        const letters = answers.get(Number(question.numero));
        if (!letters?.length) return false;

        return letters.every((letter) => question.opcoes?.[letter]);
    });

    if (!valid.length) {
        results.push({ label, error: "sem questões válidas" });
        return;
    }

    if (!WITHOUT_GUIDE && valid.length < detail.perguntas.length) {
        console.log(
            `   aviso: ${detail.perguntas.length - valid.length} questão(ões) sem resposta válida`
        );
    }

    const subject = await getSubject(item.disciplina);

    const title = `Exame de Admissão ${university.short_name || university.name} — ${item.disciplina} ${item.ano}`;

    let exam = await Exam.findOne({ where: { title } });

    let created = false;

    if (!exam) {
        if (DRY_RUN) {
            console.log(`   criaria exame: ${title}`);
            results.push({ label, dry: true, questions: valid.length });
            return;
        }

        exam = await Exam.create({
            university_id: university.id,
            subject_id: subject.id,
            title,
            year: Number(item.ano),
            exam_type: "admission",
            duration_minutes: Number(item.duracaoMinutos) || 120,
            total_marks: valid.length,
            total_questions: 0,
            status: "review",
            description: WITHOUT_GUIDE
                ? `Importado do Passei! (exame #${item.id}) — aguarda gabarito.`
                : `Importado do Passei! (exame #${item.id}).`
        });

        created = true;
    }

    if (exam && !created) {
        const existing = await ExamQuestion.count({
            where: { exam_id: exam.id }
        });

        if (existing > 0 && !FORCE) {
            console.log(`   já tem ${existing} questões — saltado`);
            results.push({ label, skipped: true, questions: existing });
            return;
        }
    }

    if (DRY_RUN) {
        console.log(`   preencheria ${valid.length} questões em "${exam.title}"`);
        results.push({ label, dry: true, questions: valid.length });
        return;
    }

    const topic = await getTopic(subject, university, item.ano);
    const transaction = await sequelize.transaction();

    try {
        // Limpar questões antigas do exame (rascunhos sem
        // questões não têm nada; com --force recomeça).
        const oldLinks = await ExamQuestion.findAll({
            where: { exam_id: exam.id },
            attributes: ["id", "question_id"],
            transaction
        });

        if (oldLinks.length) {
            const oldIds = oldLinks.map((link) => link.question_id);
            await QuestionOption.destroy({
                where: { question_id: oldIds },
                transaction
            });
            await Question.destroy({
                where: { id: oldIds },
                transaction
            });
            await ExamQuestion.destroy({
                where: { exam_id: exam.id },
                transaction
            });
        }

        let number = 0;

        for (const raw of detail.perguntas) {
            const letters = answers.get(Number(raw.numero)) || [];
            if (!WITHOUT_GUIDE && !letters.length) continue;

            // Alguns exames trazem a mesma opção em
            // minúscula e maiúscula ("a" e "A"); a chave
            // única é (question_id, option_letter), por isso
            // normalizamos e eliminamos duplicados.
            const optionMap = new Map();

            for (const [letter, text] of Object.entries(raw.opcoes || {})) {
                const key = String(letter || "").trim().toUpperCase();
                const value = String(text || "").trim();

                if (!key || !value || optionMap.has(key)) continue;

                optionMap.set(key, value);
            }

            const options = [...optionMap.entries()];

            if (!options.length) continue;

            const statement = raw.textoApoio
                ? `[Texto de apoio]\n${raw.textoApoio}\n\n${raw.enunciado}`
                : raw.enunciado;

            number += 1;

            const question = await Question.create({
                topic_id: topic.id,
                statement,
                type: raw.respostaMultipla
                    ? "multiple_choice"
                    : "multiple_choice",
                difficulty: "medium",
                explanation: explanations.get(Number(raw.numero)) || null,
                image: null,
                marks: 1,
                status: true
            }, { transaction });

            for (const [letter, text] of options) {
                await QuestionOption.create({
                    question_id: question.id,
                    option_letter: letter,
                    option_text: String(text),
                    image: null,
                    is_correct: letters.includes(letter)
                }, { transaction });
            }

            await ExamQuestion.create({
                exam_id: exam.id,
                question_id: question.id,
                question_number: number,
                marks: 1
            }, { transaction });
        }

        if (number === 0) {
            throw new Error("nenhuma questão válida para inserir");
        }

        await exam.update({
            subject_id: subject.id,
            duration_minutes: Number(item.duracaoMinutos) || exam.duration_minutes || 120,
            total_marks: number,
            total_questions: number,
            status: WITHOUT_GUIDE ? "review" : "published",
            description: WITHOUT_GUIDE
                ? `Importado do Passei! (exame #${item.id}) — aguarda gabarito.`
                : `Importado do Passei! (exame #${item.id}) — respostas sugeridas por IA.`
        }, { transaction });

        await transaction.commit();

        console.log(`   OK: ${number} questões`);
        results.push({ label, examId: exam.id, questions: number, created });
    } catch (error) {
        await transaction.rollback();
        const details = (error.errors || [])
            .map((item) => `${item.path}: ${item.message}`)
            .join("; ");
        console.log(`   ERRO: ${error.message}${details ? ` (${details})` : ""}`);
        results.push({
            label,
            error: `${error.message}${details ? ` (${details})` : ""}`
        });
    }
};

// ---------------------------------------------
// MAIN
// ---------------------------------------------

if (!fs.existsSync(GUIDE_DIR)) fs.mkdirSync(GUIDE_DIR, { recursive: true });

const listPath = path.resolve(".scratch/passei_exames.json");

if (!fs.existsSync(listPath)) {
    const list = await fetchJson(`${API}/exames`);
    fs.writeFileSync(listPath, JSON.stringify(list, null, 2));
}

const all = JSON.parse(fs.readFileSync(listPath, "utf8"))
    .filter((item) => item.nivel === "Ensino Superior")
    .filter((item) => !ONLY_EXAM || item.id === ONLY_EXAM)
    .sort((a, b) => b.ano.localeCompare(a.ano));

const universities = await University.findAll();
const universityBySlug = new Map(
    universities.map((university) => [university.slug, university])
);

let queue = all;

if (LIMIT > 0) queue = queue.slice(0, LIMIT);

console.log(
    `\n${queue.length} exame(s) de ensino superior para processar` +
    (WITHOUT_GUIDE ? " (sem gabarito)" : "") +
    (DRY_RUN ? " (dry-run)" : "")
);

let index = 0;

const worker = async () => {
    while (index < queue.length) {
        const item = queue[index++];

        try {
            const slug = universityNames[item.faculdade];
            const university = slug ? universityBySlug.get(slug) : null;

            if (!university) {
                console.log(
                    `\n=== ${item.faculdade} · ${item.disciplina} ${item.ano}` +
                    `\n   instituição não registada — saltado`
                );
                results.push({
                    label: `${item.faculdade} ${item.disciplina} ${item.ano}`,
                    error: "instituição não registada"
                });
                continue;
            }

            await processExam(item, university);
        } catch (error) {
            console.log(`\nERRO no exame ${item.id}: ${error.message}`);
            results.push({
                label: `${item.faculdade} ${item.disciplina} ${item.ano}`,
                error: error.message
            });
        }

        await sleep(250);
    }
};

await Promise.all([worker(), worker(), worker()]);

// ---------------------------------------------
// RESUMO
// ---------------------------------------------

const ok = results.filter((item) => item.questions && !item.error);
const skipped = results.filter((item) => item.skipped);
const failed = results.filter((item) => item.error);

console.log("\n========== RESUMO ==========");
console.log(`  importados: ${ok.length}`);
console.log(`  já existiam: ${skipped.length}`);
console.log(`  falhas: ${failed.length}`);
console.log(
    `  questões: ${ok.reduce((sum, item) => sum + item.questions, 0)}`
);

for (const item of failed) {
    console.log(`  FALHOU ${item.label}: ${item.error}`);
}

await sequelize.close();
