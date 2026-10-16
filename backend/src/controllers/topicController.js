import TopicService from "../services/topicService.js";


class TopicController {
    async create(req, res){
        try {
            const topic = await TopicService.create(req.body);
            return res
                .status(201)
                .json({
                    success: true,
                    message:
                        "Tópico criado com sucesso",
                    topic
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

            const topics =
                await TopicService.findAll();


            return res.json({
                success: true,
                topics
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

            const topic =
                await TopicService.findById(
                    req.params.id
                );


            return res.json({
                success: true,
                topic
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


    async bySubject(req, res) {

        try {

            const topics =
                await TopicService
                    .findBySubject(
                        req.params.subjectId
                    );


            return res.json({
                success: true,
                topics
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


    async update(req, res) {

        try {

            const topic =
                await TopicService.update(
                    req.params.id,
                    req.body
                );


            return res.json({
                success: true,
                message:
                    "Tópico atualizado com sucesso",
                topic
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
                await TopicService.delete(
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


export default new TopicController();