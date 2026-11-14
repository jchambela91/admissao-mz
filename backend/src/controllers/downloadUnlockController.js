import DownloadUnlockService from "../services/downloadUnlockService.js";

class DownloadUnlockController {

    // Aluno: pedir o desbloqueio de um grupo.
    async request(req, res) {
        try {
            const unlock = await DownloadUnlockService.request(
                req.client.id,
                req.body || {}
            );

            return res.status(201).json({
                success: true,
                message:
                    `Pedido ${unlock.reference} registado. Faça o pagamento e ` +
                    "aguarde a validação do administrador.",
                unlock: DownloadUnlockService.payload(unlock)
            });
        } catch (error) {
            return res.status(400).json({
                success: false,
                message: error.message
            });
        }
    }

    // Aluno: os meus pedidos e desbloqueios activos.
    async mine(req, res) {
        try {
            const unlocks = await DownloadUnlockService.listForClient(req.client.id);
            const access = await DownloadUnlockService.accessForClient(req.client.id);

            return res.json({ success: true, unlocks, access });
        } catch (error) {
            return res.status(400).json({
                success: false,
                message: error.message
            });
        }
    }

    // Admin: todos os pedidos.
    async index(req, res) {
        try {
            const unlocks = await DownloadUnlockService.listAll();

            return res.json({ success: true, unlocks });
        } catch (error) {
            return res.status(400).json({
                success: false,
                message: error.message
            });
        }
    }

    // Admin: validar ou recusar.
    async decide(req, res) {
        try {
            const approve = req.body?.decision !== "reject";

            const unlock = await DownloadUnlockService.decide(
                req.params.id,
                approve,
                req.user?.id || null
            );

            return res.json({
                success: true,
                message: approve
                    ? `Grupo "${unlock.group_label}" desbloqueado.`
                    : `Pedido ${unlock.reference} recusado.`,
                unlock
            });
        } catch (error) {
            return res.status(400).json({
                success: false,
                message: error.message
            });
        }
    }
}

export default new DownloadUnlockController();
