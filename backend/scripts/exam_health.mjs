// =====================================================
// SAÚDE DOS EXAMES — diagnóstico e reparação de estado
//
// Explica e corrige os três grupos que ficam parados:
//
//   review      -> questões aprovadas mas sem gabarito
//                  (nenhuma opção com is_correct = 1), por isso
//                  o publish() recusa; ou exame sem questões.
//   processing  -> o job de extracção terminou mas o estado
//                  do exame nunca avançou (ficou preso).
//   draft       -> exame criado como "lugar" para um PDF que
//                  ainda não produziu questões.
//
// O que faz com --apply:
//   1. Aplica gabaritos já guardados (documentos answer_key
//      com parsed_answers) às questões aprovadas que não têm
//      resposta — só quando a letra existe nas alternativas.
//   2. Publica os exames cujas questões estão todas válidas.
//   3. Tira de "processing" tudo o que já não está a correr.
//
// Uso:
//   node scripts/exam_health.mjs                     (simulação)
//   node scripts/exam_health.mjs --apply             (grava)
//   node scripts/exam_health.mjs --apply --answers   (aplica gabaritos)
//   node scripts/exam_health.mjs --exam=549
// =====================================================

import "dotenv/config";

import {
    Exam,
    ExamQuestion,
    ExamDocument,
    Question,
    QuestionOption,
    University,
    sequelize
} from "../src/models/index.js";

import ExamService from "../src/services/examService.js";

const APPLY = process.argv.includes("--apply");
const WITH_ANSWERS = process.argv.includes("--answers");

const examArg = process.argv.find((arg) => arg.startsWith("--exam="));
const ONLY = examArg ? Number(examArg.split("=")[1]) : null;

const normalizeLetter = (value) =>
    String(value ?? "").trim().toUpperCase().replace(/[^A-Z]/g, "");

const loadQuestions = async (examId) =>
    ExamQuestion.findAll({
        where: { exam_id: examId },
        order: [["question_number", "ASC"]],
        include: [
            {
                model: Question,
                as: "question",
                attributes: ["id"],
                include: [
                    {
                        model: QuestionOption,
                        as: "options",
                        attributes: ["id", "option_letter", "is_correct"]
                    }
                ]
            }
        ]
    });

const classify = (questions) => {
    let valid = 0;
    let noAnswer = 0;
    let noOptions = 0;
    let multiple = 0;

    for (const item of questions) {
        const options = item.question?.options || [];
        const correct = options.filter((option) => option.is_correct === true);

        if (options.length < 2) {
            noOptions++;
        } else if (correct.length === 0) {
            noAnswer++;
        } else if (correct.length > 1) {
            multiple++;
        } else {
            valid++;
        }
    }

    return { total: questions.length, valid, noAnswer, noOptions, multiple };
};

const applyStoredAnswers = async (examId) => {
    const docs = await ExamDocument.findAll({
        where: { exam_id: examId }
    });

    const answers = {};

    for (const doc of docs) {
        if (!doc.parsed_answers) continue;

        let parsed;

        try {
            parsed = JSON.parse(doc.parsed_answers);
        } catch {
            continue;
        }

        for (const [number, letter] of Object.entries(parsed || {})) {
            if (!answers[number]) {
                answers[number] = normalizeLetter(letter);
            }
        }
    }

    if (Object.keys(answers).length === 0) {
        return { applied: 0, missing: 0, noAnswerData: true };
    }

    const questions = await loadQuestions(examId);

    let applied = 0;
    let missing = 0;

    for (const item of questions) {
        const options = item.question?.options || [];

        if (options.some((option) => option.is_correct === true)) {
            continue;
        }

        const letter = answers[String(item.question_number)];

        if (!letter) {
            missing++;
            continue;
        }

        const target = options.find(
            (option) => normalizeLetter(option.option_letter) === letter
        );

        if (!target) {
            missing++;
            continue;
        }

        applied++;

        if (APPLY) {
            for (const option of options) {
                await QuestionOption.update(
                    { is_correct: option.id === target.id },
                    { where: { id: option.id } }
                );
            }
        }
    }

    return { applied, missing, noAnswerData: false };
};

const run = async () => {
    const universities = await University.findAll({
        attributes: ["id", "short_name"]
    });

    const names = new Map(
        universities.map((item) => [item.id, item.short_name])
    );

    const exams = await Exam.findAll({
        where: ONLY ? { id: ONLY } : {},
        order: [["id", "ASC"]]
    });

    const report = {
        exames: exams.length,
        por_estado: {},
        publicados: [],
        sem_material: [],
        sem_gabarito: [],
        respostas_aplicadas: 0,
        estado_corrigido: 0,
        erros: []
    };

    const blockers = {};

    for (const exam of exams) {
        report.por_estado[exam.status] =
            (report.por_estado[exam.status] || 0) + 1;

        const before = await loadQuestions(exam.id);

        if (before.length === 0) {
            if (exam.status !== "published" && exam.status !== "draft") {
                report.sem_material.push(exam.id);

                if (APPLY && exam.status === "processing") {
                    await exam.update({ status: "review" });
                    report.estado_corrigido++;
                }
            }
            continue;
        }

        if (WITH_ANSWERS && APPLY) {
            const result = await applyStoredAnswers(exam.id);
            report.respostas_aplicadas += result.applied;
        }

        const questions = APPLY ? await loadQuestions(exam.id) : before;
        const stats = classify(questions);

        const complete =
            stats.noAnswer === 0 &&
            stats.noOptions === 0 &&
            stats.multiple === 0;

        if (complete) {
            if (exam.status !== "published") {
                report.publicados.push(exam.id);

                if (APPLY) {
                    try {
                        await ExamService.publish(exam.id);
                    } catch (error) {
                        report.erros.push(`${exam.id}: ${error.message}`);
                    }
                }
            }
            continue;
        }

        const key = names.get(exam.university_id) || exam.university_id;
        blockers[key] = (blockers[key] || 0) + stats.noAnswer;
        report.sem_gabarito.push(exam.id);

        if (APPLY && exam.status === "processing") {
            await exam.update({ status: "review" });
            report.estado_corrigido++;
        }
    }

    console.log(
        JSON.stringify(
            {
                modo: APPLY ? "GRAVADO" : "SIMULACAO",
                gabaritos: WITH_ANSWERS ? "aplicar" : "nao aplicar",
                ...report,
                questoes_sem_gabarito_por_instituicao: blockers
            },
            null,
            2
        )
    );
};

run()
    .then(async () => {
        await sequelize.close();
        process.exit(0);
    })
    .catch(async (error) => {
        console.error(error.message);
        await sequelize.close();
        process.exit(1);
    });
