import {Exam,University,Subject,ExamDocument} from "../models/index.js";


class ExamService {

    // =====================================================
    // CREATE
    // =====================================================

    async create(data) {

        const university =
            await University.findByPk(
                data.university_id
            );

        if (!university) {
            throw new Error(
                "Universidade não encontrada"
            );
        }


        const subject =
            await Subject.findByPk(
                data.subject_id
            );

        if (!subject) {
            throw new Error(
                "Disciplina não encontrada"
            );
        }


        return await Exam.create({

            university_id:
                data.university_id,

            subject_id:
                data.subject_id,

            title:
                data.title,

            year:
                data.year,

            exam_type:
                data.exam_type ||
                "admission",

            duration_minutes:
                data.duration_minutes ||
                null,

            total_marks:
                data.total_marks ||
                null,

            description:
                data.description ||
                null,

            status:
                "draft"
        });
    }


    // =====================================================
    // FIND ALL - ADMIN
    // =====================================================

    async findAll() {

        return await Exam.findAll({

            include: [

                {
                    model: University,
                    as: "university",
                    attributes: [
                        "id",
                        "name",
                        "short_name"
                    ]
                },

                {
                    model: Subject,
                    as: "subject",
                    attributes: [
                        "id",
                        "name"
                    ]
                },

                {
                    model: ExamDocument,
                    as: "documents"
                }

            ],

            order: [
                ["year", "DESC"],
                ["id", "DESC"]
            ]

        });
    }


    // =====================================================
    // FIND BY ID
    // =====================================================

    async findById(id) {

        const exam =
            await Exam.findByPk(
                id,
                {
                    include: [

                        {
                            model: University,
                            as: "university"
                        },

                        {
                            model: Subject,
                            as: "subject"
                        },

                        {
                            model: ExamDocument,
                            as: "documents"
                        }

                    ]
                }
            );


        if (!exam) {
            throw new Error(
                "Exame não encontrado"
            );
        }


        return exam;
    }


    // =====================================================
    // FIND PUBLISHED EXAMS BY SUBJECT
    // =====================================================

    async findPublishedBySubject(
        subjectId
    ) {

        const subject =
            await Subject.findByPk(
                subjectId
            );


        if (!subject) {

            throw new Error(
                "Disciplina não encontrada"
            );

        }


        return await Exam.findAll({

            where: {

                subject_id:
                    subjectId,

                status:
                    "published"

            },

            include: [

                {
                    model: University,

                    as: "university",

                    attributes: [
                        "id",
                        "name",
                        "short_name"
                    ]

                },

                {
                    model: Subject,

                    as: "subject",

                    attributes: [
                        "id",
                        "name"
                    ]

                }

            ],

            attributes: [
                "id",
                "university_id",
                "subject_id",
                "title",
                "year",
                "exam_type",
                "duration_minutes",
                "total_marks",
                "total_questions",
                "description",
                "status"
            ],

            order: [
                ["year", "DESC"],
                ["id", "DESC"]
            ]

        });
    }

    async findAllPublished() {
        return await Exam.findAll({
            where: { status: "published" },
            include: [
                {
                    model: University,
                    as: "university",
                    attributes: ["id", "name", "short_name"]
                },
                {
                    model: Subject,
                    as: "subject",
                    attributes: ["id", "name"]
                }
            ],
            attributes: [
                "id", "university_id", "subject_id", "title", "year",
                "exam_type", "duration_minutes", "total_marks",
                "total_questions", "description", "status"
            ],
            order: [["year", "DESC"], ["id", "DESC"]]
        });
    }


    // =====================================================
    // UPDATE
    // =====================================================

    async update(id, data) {

        const exam =
            await this.findById(id);


        if (data.university_id) {

            const university =
                await University.findByPk(
                    data.university_id
                );


            if (!university) {

                throw new Error(
                    "Universidade não encontrada"
                );

            }

        }


        if (data.subject_id) {

            const subject =
                await Subject.findByPk(
                    data.subject_id
                );


            if (!subject) {

                throw new Error(
                    "Disciplina não encontrada"
                );

            }

        }


        await exam.update(data);

        return await this.findById(id);
    }


    // =====================================================
    // DELETE
    // =====================================================

    async delete(id) {

        const exam =
            await this.findById(id);

        await exam.destroy();


        return {

            message:
                "Exame eliminado com sucesso"

        };
    }

    async deactivate(id) {
        const exam = await this.findById(id);
        await exam.update({ status: "inactive" });
        return await this.findById(id);
    }


    // =====================================================
    // PUBLISH
    // =====================================================

    async publish(id) {

        const exam =
            await this.findById(id);


        if (
            exam.total_questions <= 0
        ) {

            throw new Error(
                "O exame precisa possuir pelo menos uma questão antes de ser publicado"
            );

        }


        if (
            Number(
                exam.total_marks
            ) <= 0
        ) {

            throw new Error(
                "A pontuação total do exame é inválida"
            );

        }


        await exam.update({

            status:
                "published"

        });


        return await this.findById(id);
    }

}


export default new ExamService();
