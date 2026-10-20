import FacultyService from "../services/facultyService.js";

class FacultyController {

    async create(req, res) {
        try {
            const faculty =
                await FacultyService.create(req.body);

            return res.status(201).json({
                success: true,
                message: "Faculdade criada com sucesso",
                faculty
            });

        } catch (error) {
            return res.status(400).json({
                success: false,
                message: error.message
            });
        }
    }


    async index(req, res) {
        try {
            const faculties =
                await FacultyService.findAll();

            return res.json({
                success: true,
                faculties
            });

        } catch (error) {
            return res.status(500).json({
                success: false,
                message: error.message
            });
        }
    }


    async byUniversity(req, res) {
        try {
            const faculties =
                await FacultyService.findByUniversity(
                    req.params.universityId
                );

            return res.json({
                success: true,
                faculties
            });

        } catch (error) {
            return res.status(400).json({
                success: false,
                message: error.message
            });
        }
    }


    async show(req, res) {
        try {
            const faculty =
                await FacultyService.findById(req.params.id);

            return res.json({
                success: true,
                faculty
            });

        } catch (error) {
            return res.status(404).json({
                success: false,
                message: error.message
            });
        }
    }


    async update(req, res) {
        try {
            const faculty =
                await FacultyService.update(
                    req.params.id,
                    req.body
                );

            return res.json({
                success: true,
                message: "Faculdade actualizada com sucesso",
                faculty
            });

        } catch (error) {
            return res.status(400).json({
                success: false,
                message: error.message
            });
        }
    }


    async delete(req, res) {
        try {
            const result =
                await FacultyService.delete(req.params.id);

            return res.json({
                success: true,
                ...result
            });

        } catch (error) {
            return res.status(400).json({
                success: false,
                message: error.message
            });
        }
    }

}

export default new FacultyController();
