import {Subject,Course,CourseSubject} from "../models/index.js";


class SubjectService {
    async create(data) {
        const exists =
            await Subject.findOne({
                where: {
                    name: data.name
                }
            });


        if (exists) {

            throw new Error(
                "Esta disciplina já existe"
            );

        }


        return await Subject.create(
            data
        );

    }


    async findAll() {
        return await Subject.findAll({
            order: [
                ["name", "ASC"]
            ]
        });

    }


    async findById(id) {

        const subject =
            await Subject.findByPk(
                id,
                {
                    include: [
                        {
                            model: Course,
                            as: "courses",

                            through: {
                                attributes: [
                                    "required",
                                    "weight"
                                ]
                            }
                        }
                    ]
                }
            );


        if (!subject) {

            throw new Error(
                "Disciplina não encontrada"
            );

        }


        return subject;

    }


    async update(id, data) {

        const subject =
            await this.findById(id);


        await subject.update(
            data
        );


        return subject;

    }


    async delete(id) {

        const subject =
            await this.findById(id);


        await subject.destroy();


        return {
            message:
                "Disciplina eliminada com sucesso"
        };

    }


    // ==========================================
    // ASSOCIAR DISCIPLINA AO CURSO
    // ==========================================

    async addToCourse(
        courseId,
        subjectId,
        required = true
    ) {

        const course =
            await Course.findByPk(
                courseId
            );


        if (!course) {

            throw new Error(
                "Curso não encontrado"
            );

        }


        const subject =
            await Subject.findByPk(
                subjectId
            );


        if (!subject) {

            throw new Error(
                "Disciplina não encontrada"
            );

        }


        const [
            courseSubject,
            created
        ] =
            await CourseSubject.findOrCreate({

                where: {
                    course_id:
                        courseId,

                    subject_id:
                        subjectId
                },

                defaults: {
                    required
                }

            });


        if (!created) {

            throw new Error(
                "Esta disciplina já está associada ao curso"
            );

        }


        return courseSubject;

    }


    // ==========================================
    // REMOVER DISCIPLINA DO CURSO
    // ==========================================

    async removeFromCourse(
        courseId,
        subjectId
    ) {

        const relation =
            await CourseSubject.findOne({

                where: {
                    course_id:
                        courseId,

                    subject_id:
                        subjectId
                }

            });


        if (!relation) {

            throw new Error(
                "Esta disciplina não está associada ao curso"
            );

        }


        await relation.destroy();


        return {
            message:
                "Disciplina removida do curso"
        };

    }


      // =========================================================
    // BUSCAR DISCIPLINAS DE UM CURSO
    // =========================================================

    async findByCourse(courseId){
        const course = await Course.findByPk(courseId);
        if (!course){
            throw new Error(
                "Curso não encontrado"
            );
        }

        const subjects = await Subject.findAll({

                include: [
                    {
                        model: Course,
                        as: "courses",

                        where: {
                            id: courseId
                        },

                        through: {
                            attributes: [
                                "required",
                                "weight"
                            ]
                        }
                    }
                ],

                order: [
                    ["name", "ASC"]
                ]

            });


        return subjects;
    }

    async updateCourseSubject(courseId, subjectId, data) {
    const relation = await CourseSubject.findOne({
        where: {
            course_id: courseId,
            subject_id: subjectId
        }
    });

    if (!relation) {
        throw new Error(
            "Esta disciplina não está associada a este curso"
        );
    }

    await relation.update({
        required: data.required
    });

    return relation;
}

}


export default new SubjectService();
