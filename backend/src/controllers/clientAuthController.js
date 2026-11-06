import clientAuthService from "../services/clientAuthService.js";
import clientOtpService from "../services/clientOtpService.js";

class ClientAuthController {

    async register(req, res) {

        try {

            const client = await clientAuthService.register(
                req.body
            );

            return res.status(201).json({
                message: "Conta criada com sucesso.",
                client
            });

        } catch (error) {

            console.error(error);

            return res.status(400).json({
                message: error.message
            });
        }
    }


    async login(req, res) {

        try {

            const {
                email,
                identifier,
                password
            } = req.body;

            const result = await clientAuthService.login(
                identifier || email,
                password
            );

            return res.status(200).json({
                message: "Login realizado com sucesso.",
                ...result
            });

        } catch (error) {

            console.error(error);

            return res.status(401).json({
                message: error.message
            });
        }
    }


    async requestOtp(req, res) {

        try {

            const result = await clientOtpService.requestCode(
                req.body?.identifier || req.body?.phone || req.body?.email
            );

            return res.status(200).json(result);

        } catch (error) {

            console.error(error);

            return res.status(error.status || 400).json({
                message: error.message
            });
        }
    }


    async verifyOtp(req, res) {

        try {

            const result = await clientOtpService.verifyCode(
                req.body?.identifier || req.body?.phone || req.body?.email,
                req.body?.code
            );

            return res.status(200).json({
                message: "Login realizado com sucesso.",
                ...result
            });

        } catch (error) {

            console.error(error);

            return res.status(error.status || 401).json({
                message: error.message
            });
        }
    }


    async me(req, res) {

        try {

            const client = await clientAuthService.findById(
                req.client.id
            );

            if (!client) {

                return res.status(404).json({
                    message: "Cliente não encontrado."
                });
            }

            return res.status(200).json({
                client
            });

        } catch (error) {

            console.error(error);

            return res.status(500).json({
                message: "Erro ao obter dados do cliente."
            });
        }
    }

    async updateMe(req, res) {
    try {
        const client = await clientAuthService.updateProfile(
            req.client.id,
            req.body
        );

        return res.status(200).json({
            message: "Perfil atualizado com sucesso.",
            client
        });

    } catch (error) {
        console.error(error);

        return res.status(400).json({
            message: error.message
        });
    }
}
}

export default new ClientAuthController();