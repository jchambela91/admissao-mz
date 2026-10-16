import CourseService from "../services/courseService.js";


class CourseController {

    async create(req, res) {

        try {

            const course =
                await CourseService.create(
                    req.body
                );


            return res
                .status(201)
                .json({
                    success: true,
                    message:
                        "Curso criado com sucesso",
                    course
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

            const courses =
                await CourseService.findAll();


            return res.json({
                success: true,
                courses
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

            const course =
                await CourseService.findById(
                    req.params.id
                );


            return res.json({
                success: true,
                course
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


    async byUniversity(req, res) {

        try {

            const courses =
                await CourseService
                    .findByUniversity(
                        req.params.universityId
                    );


            return res.json({
                success: true,
                courses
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


    async byFaculty(req, res) {

        try {

            const courses =
                await CourseService
                    .findByFaculty(
                        req.params.facultyId
                    );


            return res.json({
                success: true,
                courses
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


    async update(req, res) {

        try {

            const course =
                await CourseService.update(
                    req.params.id,
                    req.body
                );


            return res.json({
                success: true,
                message:
                    "Curso atualizado com sucesso",
                course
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
                await CourseService.delete(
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

}


export default new CourseController();