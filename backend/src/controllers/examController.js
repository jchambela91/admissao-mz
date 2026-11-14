import ExamService  from "../services/examService.js";
import ExamDocumentService from "../services/examDocumentService.js";
import SolvedExamService from "../services/solvedExamService.js";
import panelAccessService from "../services/panelAccessService.js";
import DownloadUnlockService from "../services/downloadUnlockService.js";
import { validateAndPublishExam } from "../services/bulkUploadService.js";
import ExamImportService from "../services/examImportService.js";


class ExamController {
    async create(req, res){
        try {
            const exam =  await ExamService.create(req.body);
            return res
                .status(201)
                .json({
                    success: true,
                    message:
                        "Exame criado com sucesso",
                    exam
                });

        } catch (error) {
            return res
                .status(400)
                .json({
                    success: false,
                    message:
                        error.message
                });

        }

    }


    async index(req, res){
        try {

            const exams = await ExamService.findAll();
            return res.json({
                success: true,
                exams
            });

        } catch (error) {
            return res
                .status(500)
                .json({
                    success: false,
                    message:
                        error.message
                });

        }

    }


    async show(req, res) {
        try {
            const exam = await ExamService.findById(req.params.id);
            return res.json({
                success: true,
                exam
            });
        } catch (error){
            return res
                .status(404)
                .json({
                    success: false,
                    message:
                        error.message
                });

        }

    }


    async update(req, res) {

        try {
            const exam = await ExamService.update(
                    req.params.id,
                    req.body
                );
            return res.json({
                success: true,
                message:
                    "Exame atualizado com sucesso",
                exam
            });

        } catch (error) {
            return res
                .status(400)
                .json({
                    success: false,
                    message:
                        error.message
                });

        }

    }


    async delete(req, res) {
        try {
            const result =
                await ExamService.delete(
                    req.params.id
                );


            return res.json({
                success: true,
                ...result
            });

        } catch (error) {
            return res
                .status(400)
                .json({
                    success: false,
                    message:
                        error.message
                });

        }

    }

    async deactivate(req, res) {
        try {
            const exam = await ExamService.deactivate(req.params.id);
            return res.json({
                success: true,
                message: "Exame inactivado com sucesso.",
                exam
            });
        } catch (error) {
            return res.status(400).json({ success: false, message: error.message });
        }
    }

    async publish(req, res) {

    try {

        const exam =
            await ExamService.publish(
                req.params.id
            );


        return res.json({
            success: true,
            message:
                "Exame publicado com sucesso",
            exam
        });


    } catch (error) {

        return res
            .status(400)
            .json({
                success: false,
                message:
                    error.message
            });

    }

    }

    async importWithAnswers(req, res) {
        try {
            const examFile =
                req.files?.exam?.[0] || null;

            const answerFile =
                req.files?.answer_key?.[0] || null;


            const report =
                await ExamImportService.importWithAnswers(
                    req.params.examId,
                    examFile,
                    answerFile
                );


            return res.json({
                success: true,
                message: report.publicado
                    ? "Questões extraídas e gravadas. O exame já estava publicado; reveja e confirme a publicação no fim da página."
                    : "Questões extraídas e gabarito aplicado. Reveja as questões e publique no fim da página.",
                report
            });

        } catch (error) {

            return res.status(400).json({
                success: false,
                message: error.message
            });

        }
    }


    async validateAndPublish(req, res) {
        try {
            const exam = await validateAndPublishExam(
                req.params.id,
                req.body?.answers || {}
            );
            return res.json({
                success: true,
                message: "Respostas validadas e exame publicado.",
                exam
            });
        } catch (error) {
            return res.status(400).json({
                success: false,
                message: error.message
            });
        }
    }

    // =================================================
    // PACOTE DE EXAMES RESOLVIDOS (ZIP)
    // Junta os PDFs de respostas de todos os exames de
    // um cartão (disciplina + universidade). Exige o
    // mesmo acesso pago do download individual.
    // =================================================

    async solvedBundle(req, res) {
        try {
            await panelAccessService.requireAccess(
                req.client.id,
                "solved_exams"
            );

            const examIds = String(req.query.exam_ids || "")
                .split(",")
                .map((value) => Number(value.trim()))
                .filter((value) => Number.isInteger(value) && value > 0)
                .slice(0, 200);

            if (!examIds.length) {
                return res.status(400).json({
                    success: false,
                    message: "Indique os exames a incluir no pacote."
                });
            }

            /*
             * A subscrição abre a página; cada grupo (disciplina +
             * universidade) é pago à parte (185 MT) e só sai depois da
             * validação do admin. A chave é calculada aqui a partir dos
             * exames pedidos — nunca vem do browser.
             */
            const groupKeys = new Set();

            for (const examId of examIds) {
                const key = await DownloadUnlockService.groupKeyForExam(examId);

                if (key) groupKeys.add(key);
            }

            // As miscelâneas (Perguntas frequentes) usam o mesmo
            // pacote ZIP, mas com o desbloqueio de 35 MT.
            const scope = String(req.query.scope || "solved_exams") === "frequent_questions"
                ? "frequent_questions"
                : "solved_exams";

            for (const key of groupKeys) {
                await DownloadUnlockService.requireAccess(
                    req.client.id,
                    scope,
                    key
                );
            }

            const bundle = await SolvedExamService.buildBundle(examIds);

            if (!bundle) {
                return res.status(404).json({
                    success: false,
                    message: "Não há exames resolvidos para esta disciplina."
                });
            }

            res.set("Content-Type", "application/zip");
            res.set("Content-Length", String(bundle.buffer.length));
            res.set(
                "Content-Disposition",
                `attachment; filename="${bundle.fileName}"`
            );

            return res.send(bundle.buffer);

        } catch (error) {
            return res
                .status(error.status || 500)
                .json({
                    success: false,
                    message: error.message
                });
        }
    }

    async published(req, res) {
        try {
            const exams = await ExamService.findAllPublished();
            const shaped = await Promise.all(exams.map(async (exam) => {
                const plain = exam.toJSON();
                const hasDocument = await ExamDocumentService.hasExamDocument(plain.id);
                return {
                    ...plain,
                    document_url: hasDocument ? `/api/exams/${plain.id}/document` : null
                };
            }));
            return res.json({ success: true, exams: shaped });
        } catch (error) {
            return res.status(400).json({ success: false, message: error.message });
        }
    }

    async publishedBySubject(req, res) {

    try {        const exams =
            await ExamService.findPublishedBySubject(
                req.params.subjectId
            );

        // Dizer ao painel do aluno se o exame tem um
        // enunciado (PDF) disponível. O ficheiro em si
        // só é servido pela rota autenticada abaixo.
        const shaped = await Promise.all(
            exams.map(async (exam) => {
                const plain =
                    typeof exam.toJSON === "function"
                        ? exam.toJSON()
                        : { ...exam };

                const hasDocument =
                    await ExamDocumentService
                        .hasExamDocument(plain.id);

                return {
                    ...plain,
                    document_url: hasDocument
                        ? `/api/exams/${plain.id}/document`
                        : null
                };
            })
        );

        return res.json({
            success: true,
            exams: shaped
        });

    } catch (error) {

        return res
            .status(400)
            .json({

                success: false,

                message:
                    error.message

            });

    }

}


    // ==================================================
    // EXAMES RESOLVIDOS (PAINEL PAGO)
    //
    // Lista os exames publicados que trazem caderno de
    // respostas. A lista é pública dentro da área do
    // aluno; os PDFs só são entregues a quem tem o
    // acesso confirmado (ver streamSolvedDocument).
    // ==================================================

    async solved(req, res) {
        try {

            const exams =
                await SolvedExamService.listForClient();

            return res.json({
                success: true,
                exams
            });

        } catch (error) {

            return res
                .status(400)
                .json({
                    success: false,
                    message: error.message
                });

        }

    }

}


export default new ExamController();
