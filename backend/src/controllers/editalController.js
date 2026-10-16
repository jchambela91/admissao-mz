import EditalService
    from "../services/editalService.js";


class EditalController {

    // ==================================================
    // UPLOAD (admin)
    // ==================================================

    async upload(req, res) {
        try {
            const edital =
                await EditalService.upload(
                    req.body?.university_id,
                    req.file,
                    req.body?.title
                );


            return res
                .status(201)
                .json({
                    success: true,
                    message:
                        "Edital enviado com sucesso",
                    edital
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
    // LISTAR (público; ?university_id= filtra)
    // ==================================================

    async index(req, res) {
        try {
            const universityId =
                req.query?.university_id || null;


            const editais =
                await EditalService.findAll(
                    universityId
                );


            return res.json({
                success: true,
                editais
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


    // ==================================================
    // REMOVER (admin)
    // ==================================================

    async remove(req, res) {
        try {
            await EditalService.remove(
                req.params.id
            );


            return res.json({
                success: true,
                message:
                    "Edital removido com sucesso"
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

}


export default new EditalController();
