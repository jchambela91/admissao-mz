import UniversityService from "../services/universityService.js";

class UniversityController {

    async create(req, res) {
        try {
            const university = await UniversityService.create(req.body);
            return res
                .status(201)
                .json({
                    success: true,
                    university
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


    async index(req, res) {
        try {
            const universities =
                await UniversityService.findAll();

            return res.json({
                success: true,
                universities
            });

        } catch (error) {

            return res
                .status(500)
                .json({
                    success: false,
                    message: error.message
                });
        }
    }


    async show(req, res) {

        try {

            const university =
                await UniversityService.findById(
                    req.params.id
                );

            return res.json({
                success: true,
                university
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


    async update(req, res) {

        try {

            const university =
                await UniversityService.update(
                    req.params.id,
                    req.body
                );

            return res.json({
                success: true,
                university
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


    async delete(req, res) {

        try {

            const result =
                await UniversityService.delete(
                    req.params.id
                );

            return res.json({
                success: true,
                ...result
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

}

export default new UniversityController();