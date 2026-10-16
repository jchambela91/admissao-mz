import ContactService from "../services/contactService.js";


class ContactController {

    // ==================================================
    // PÚBLICO — enviar mensagem
    // ==================================================

    async create(req, res) {
        try {

            const contact =
                await ContactService.create(
                    req.body || {}
                );


            return res
                .status(201)
                .json({
                    success: true,
                    message:
                        "Mensagem enviada com sucesso. " +
                        "Entraremos em contacto o mais breve possível.",
                    contact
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
    // ADMIN — listar
    // ==================================================

    async index(req, res) {
        try {

            const contacts =
                await ContactService.findAll();


            return res.json({
                success: true,
                contacts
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
    // ADMIN — marcar como lida
    // ==================================================

    async markRead(req, res) {
        try {

            const contact =
                await ContactService.markRead(
                    req.params.id
                );


            return res.json({
                success: true,
                contact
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


    // ==================================================
    // ADMIN — remover
    // ==================================================

    async remove(req, res) {
        try {

            await ContactService.remove(
                req.params.id
            );


            return res.json({
                success: true,
                message:
                    "Mensagem removida"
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


export default new ContactController();
