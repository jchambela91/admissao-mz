import subscriptionService from "../services/subscriptionService.js";

class SubscriptionController {
    async plans(req, res) {
        try {
            const plans = await subscriptionService.listPlans();
            return res.json({ success: true, plans });
        } catch (error) {
            return res.status(500).json({ success: false, message: error.message });
        }
    }

    async requestManualPayment(req, res) {
        try {
            const result = await subscriptionService.initiateManualPayment(
                req.client.id,
                req.body || {}
            );
            return res.status(201).json({ success: true, ...result });
        } catch (error) {
            return res.status(400).json({ success: false, message: error.message });
        }
    }

    async adminManualPayment(req, res) {
        try {
            const clientId = Number(req.body?.client_id);
            if (!Number.isInteger(clientId) || clientId <= 0) {
                return res.status(400).json({ success: false, message: "Seleccione um aluno válido." });
            }
            const result = await subscriptionService.createManualPaymentForClient(
                clientId,
                req.body || {},
                req.user?.id ?? null
            );
            return res.status(result.activated ? 201 : 202).json({
                success: true,
                message: result.activated
                    ? `Subscrição activada pela referência ${result.reference} (${Number(result.plan.amount)} MT).`
                    : result.message,
                ...result
            });
        } catch (error) {
            return res.status(400).json({ success: false, message: error.message });
        }
    }

    async validatePayment(req, res) {
        try {
            const payment = await subscriptionService.validatePaymentByAdmin(
                Number(req.params.id),
                {
                    decision: req.body?.decision || "approve",
                    providerReference: req.body?.provider_reference || null,
                    adminId: req.user?.id ?? null
                }
            );
            return res.json({
                success: true,
                message: payment.status === "paid"
                    ? `Pagamento ${payment.external_reference} validado. Subscrição actualizada.`
                    : `Pagamento ${payment.external_reference} rejeitado.`,
                payment
            });
        } catch (error) {
            return res.status(400).json({ success: false, message: error.message });
        }
    }

    async studentSummary(req, res) {
        try {
            return res.json({ success: true, ...(await subscriptionService.getStudentSummary(req.client.id)) });
        } catch (error) {
            return res.status(400).json({ success: false, message: error.message });
        }
    }

    async startMpesaPayment(req, res) {
        try {
            const result = await subscriptionService.initiateMpesaPayment(
                req.client.id,
                req.body?.payer_phone
            );
            if (!result.accepted && !result.pending) {
                return res.status(422).json({
                    success: false,
                    ...result,
                    message: result.provider_message
                });
            }
            return res.status(202).json({ success: true, ...result });
        } catch (error) {
            const notConfigured = /não está configurado/i.test(error.message);
            const badRequest = /número M-Pesa|preço da subscrição|Aluno não encontrado|pagamento M-Pesa por confirmar|MPESA_TIMEOUT_MS/i.test(error.message);
            return res.status(notConfigured ? 503 : badRequest ? 400 : 502).json({
                success: false,
                message: error.message
            });
        }
    }

    async adminOverview(req, res) {
        try {
            return res.json({ success: true, ...(await subscriptionService.listAdminClients()) });
        } catch (error) {
            return res.status(500).json({ success: false, message: error.message });
        }
    }

    async updatePlan(req, res) {
        try {
            const plan = await subscriptionService.updatePlan(req.body || {});
            return res.json({ success: true, message: "Preço da subscrição actualizado.", plan });
        } catch (error) {
            return res.status(400).json({ success: false, message: error.message });
        }
    }

    async startAdminMpesaPayment(req, res) {
        try {
            const clientId = Number(req.body?.client_id);
            if (!Number.isInteger(clientId) || clientId <= 0) {
                return res.status(400).json({ success: false, message: "Seleccione um aluno válido." });
            }
            const result = await subscriptionService.initiateMpesaPayment(
                clientId,
                req.body?.payer_phone
            );
            if (!result.accepted && !result.pending) {
                return res.status(422).json({ success: false, ...result, message: result.provider_message });
            }
            return res.status(202).json({ success: true, ...result });
        } catch (error) {
            const notConfigured = /não está configurado/i.test(error.message);
            const badRequest = /número M-Pesa|preço da subscrição|Aluno não encontrado|pagamento M-Pesa por confirmar|MPESA_TIMEOUT_MS/i.test(error.message);
            return res.status(notConfigured ? 503 : badRequest ? 400 : 502).json({
                success: false,
                message: error.message
            });
        }
    }
}

export default new SubscriptionController();
