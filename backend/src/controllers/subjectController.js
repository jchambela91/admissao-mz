import SubjectService from "../services/subjectService.js";


class SubjectController {
    async create(req, res) {
        try {
            const subject = await SubjectService.create(req.body);


            return res.status(201).json({
                    success: true,
                    message:
                        "Disciplina criada com sucesso",
                    subject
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


    async index(req, res) {
        try {

            const subjects = await SubjectService.findAll();
            return res.json({
                success: true,
                subjects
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

            const subject =
                await SubjectService.findById(
                    req.params.id
                );


            return res.json({
                success: true,
                subject
            });

        } catch (error) {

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

            const subject =
                await SubjectService.update(
                    req.params.id,
                    req.body
                );


            return res.json({
                success: true,
                message:
                    "Disciplina atualizada com sucesso",
                subject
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
                await SubjectService.delete(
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


    async addToCourse(req, res){
        try {
            const {course_id,subject_id,required} = req.body;
            const relation =
                await SubjectService
                    .addToCourse(
                        course_id,
                        subject_id,
                        required ?? true
                    );


            return res
                .status(201)
                .json({
                    success: true,
                    message:
                        "Disciplina associada ao curso com sucesso",
                    relation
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


    async removeFromCourse(req, res) {

        try {

            const result =
                await SubjectService
                    .removeFromCourse(
                        req.params.courseId,
                        req.params.subjectId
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

    async byCourse(req, res) {

    try {

        const subjects =
            await SubjectService.findByCourse(
                req.params.courseId
            );


        return res.json({
            success: true,
            subjects
        });

    } catch (error) {

        return res
            .status(404)
            .json({
                success: false,
                message: error.message
            });

    }
}

async updateCourseSubject(req, res) {
    try {
        const {
            courseId,
            subjectId
        } = req.params;

        const relation =
            await SubjectService.updateCourseSubject(
                courseId,
                subjectId,
                req.body
            );

        return res.json({
            success: true,
            message: "Associação atualizada com sucesso",
            relation
        });

    } catch (error) {

        console.error(
            "Erro ao atualizar associação:",
            error
        );

        return res.status(400).json({
            success: false,
            message: error.message
        });
    }
}

}


export default new SubjectController();