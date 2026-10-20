import ExamService  from "../services/examService.js";
import ExamDocumentService from "../services/examDocumentService.js";
import { validateAndPublishExam } from "../services/bulkUploadService.js";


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

}


export default new ExamController();
