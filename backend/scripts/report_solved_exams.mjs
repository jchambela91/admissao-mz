// ======================================================
// RELATÓRIO DO PAINEL "EXAMES RESOLVIDOS"
//
// Explica porque um exame publicado aparece (ou não) em
// /client/exames-resolvidos. A lista do cliente só inclui
// exames que:
//   1. estejam com status = "published";
//   2. tenham um documento document_type = "answer_key";
//   3. tenham esse PDF acessível no disco do servidor.
//
// Uso (na raiz de backend/):
//   node scripts/report_solved_exams.mjs
// ======================================================
import "dotenv/config";

import ExamDocumentService from "../src/services/examDocumentService.js";
import SolvedExamService from "../src/services/solvedExamService.js";
import { Exam, ExamDocument, sequelize } from "../src/models/index.js";

const main = async () => {
    const exams = await Exam.findAll({
        where: { status: "published" },
        attributes: ["id", "title", "year", "status", "catalog_only"],
        order: [["id", "DESC"]]
    });

    const ids = exams.map((exam) => exam.id);

    const documents = ids.length
        ? await ExamDocument.findAll({
              where: { exam_id: ids, document_type: "answer_key" },
              order: [["id", "DESC"]]
          })
        : [];

    const latest = new Map();

    for (const document of documents) {
        if (!latest.has(document.exam_id)) {
            latest.set(document.exam_id, document);
        }
    }

    const listed = await SolvedExamService.listForClient();
    const listedIds = new Set(listed.map((exam) => exam.id));

    const noAnswerKey = [];
    const missingFile = [];

    for (const exam of exams) {
        if (listedIds.has(exam.id)) continue;

        const document = latest.get(exam.id);

        if (!document) {
            noAnswerKey.push(exam);
            continue;
        }

        const found = await ExamDocumentService.findAnswerKeyDocument(exam.id);

        if (!found) {
            missingFile.push({ exam, document });
        }
    }

    console.log(`exames publicados: ${exams.length}`);
    console.log(`listados no painel: ${listed.length}`);
    console.log(`  sem gabarito registado: ${noAnswerKey.length}`);
    console.log(`  ficheiro do gabarito em falta: ${missingFile.length}`);

    if (missingFile.length) {
        console.log("\nficheiros em falta (copiar para src/uploads/):");

        for (const { exam, document } of missingFile.slice(0, 25)) {
            console.log(
                `  exame ${exam.id} — ${exam.title || "(sem título)"} ` +
                    `(${exam.year || "?"}) | ${document.file_path}`
            );
        }

        if (missingFile.length > 25) {
            console.log(`  ... e ${missingFile.length - 25} outros`);
        }
    }

    if (noAnswerKey.length) {
        console.log("\nsem gabarito registado:");

        for (const exam of noAnswerKey.slice(0, 15)) {
            console.log(
                `  exame ${exam.id} — ${exam.title || "(sem título)"} (${exam.year || "?"})`
            );
        }

        if (noAnswerKey.length > 15) {
            console.log(`  ... e ${noAnswerKey.length - 15} outros`);
        }
    }

    await sequelize.close();
};

main().catch(async (error) => {
    console.error("FALHOU:", error.message);
    await sequelize.close().catch(() => {});
    process.exitCode = 1;
});
