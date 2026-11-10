import panelAccessService from "../services/panelAccessService.js";

const fail = (res, error, fallback = 500) => {
    console.error(error);
    return res.status(error.status || fallback).json({
        success: false,
        message: error.message,
        ...(error.wait_seconds ? { wait_seconds: error.wait_seconds } : {})
    });
};

class PanelController {
    async config(req, res) {
        try {
            return res.json({ success: true, ...(await panelAccessService.publicConfig()) });
        } catch (error) {
            return fail(res, error);
        }
    }

    async status(req, res) {
        try {
            return res.json({ success: true, ...(await panelAccessService.clientStatus(req.client.id)) });
        } catch (error) {
            return fail(res, error, 400);
        }
    }

    async pay(req, res) {
        try {
            const result = await panelAccessService.initiatePayment(
                req.client.id,
                req.params.panel,
                req.body?.payer_phone,
                req.body?.provider === "emola" ? "emola" : "mpesa",
                req.body?.proof_reference
            );

            return res.status(202).json({ success: true, ...result });
        } catch (error) {
            return fail(res, error, 400);
        }
    }

    async confirm(req, res) {
        try {
            const result = await panelAccessService.confirmPayment(
                req.client.id,
                req.params.panel,
                req.params.reference
            );

            return res.json({ success: true, ...result });
        } catch (error) {
            return fail(res, error, 409);
        }
    }

    async adminAccesses(req, res) {
        try {
            return res.json({
                success: true,
                accesses: await panelAccessService.listAccesses()
            });
        } catch (error) {
            return fail(res, error);
        }
    }

    async adminConfirm(req, res) {
        try {
            return res.json({
                success: true,
                message: "Acesso activado manualmente.",
                access: await panelAccessService.confirmAccessByAdmin(req.params.id)
            });
        } catch (error) {
            return fail(res, error, 400);
        }
    }

    async updateSetting(req, res) {
        try {
            return res.json({
                success: true,
                message: "Configuração do painel actualizada.",
                panel: await panelAccessService.updateSetting(req.params.panel, req.body || {})
            });
        } catch (error) {
            return fail(res, error, 400);
        }
    }
}

export default new PanelController();
