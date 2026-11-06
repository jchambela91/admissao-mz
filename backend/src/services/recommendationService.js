import crypto from "node:crypto";
import { Client, Recommendation } from "../models/index.js";
import emailService from "./emailService.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const STATUS_LABELS = {
    pending: "Pendente",
    registered: "Não subscrito",
    subscribed: "Subscrito"
};

const withStatus = (message, status) => {
    const error = new Error(message);
    error.status = status;
    return error;
};

class RecommendationService {
    appUrl() {

        return (process.env.APP_URL || "http://localhost:5173")
            .trim()
            .replace(/\/+$/, "");
    }

    signupUrl(token) {

        return `${this.appUrl()}/cadastro?ref=${encodeURIComponent(token)}`;
    }

    statusOf(recommendation) {

        if (!recommendation.recommended_client_id) {
            return "pending";
        }

        const expiresAt = recommendation.recommendedClient?.subscription_expires_at;

        if (expiresAt && new Date(expiresAt).getTime() > Date.now()) {
            return "subscribed";
        }

        return "registered";
    }

    serialize(recommendation) {

        const recommendedClient = recommendation.recommendedClient || null;
        const status = this.statusOf(recommendation);

        return {
            id: recommendation.id,
            name: recommendation.name,
            email: recommendation.email,
            phone: recommendedClient?.phone || null,
            status,
            status_label: STATUS_LABELS[status],
            created_at: recommendation.createdAt,
            accepted_at: recommendation.accepted_at,
            recommended_client: recommendedClient
                ? {
                    id: recommendedClient.id,
                    name: recommendedClient.name,
                    email: recommendedClient.email,
                    phone: recommendedClient.phone,
                    subscription_expires_at: recommendedClient.subscription_expires_at
                }
                : null
        };
    }

    async listForClient(clientId) {

        const recommendations = await Recommendation.findAll({
            where: {
                client_id: clientId
            },
            include: [
                {
                    model: Client,
                    as: "recommendedClient",
                    attributes: [
                        "id",
                        "name",
                        "email",
                        "phone",
                        "subscription_expires_at"
                    ],
                    required: false
                }
            ],
            order: [
                ["createdAt", "DESC"]
            ]
        });

        return recommendations.map(
            (recommendation) => this.serialize(recommendation)
        );
    }

    async create(clientId, data) {

        const name = String(data?.name || "").trim();
        const email = String(data?.email || "").trim().toLowerCase();

        if (name.length < 2) {
            throw withStatus(
                "Indique o nome da pessoa que quer recomendar.",
                400
            );
        }

        if (name.length > 150) {
            throw withStatus(
                "O nome não pode exceder 150 caracteres.",
                400
            );
        }

        if (!EMAIL_PATTERN.test(email)) {
            throw withStatus(
                "Indique um email válido.",
                400
            );
        }

        const referrer = await Client.findByPk(clientId, {
            attributes: ["id", "name", "email"]
        });

        if (!referrer) {
            throw withStatus("Cliente não encontrado.", 404);
        }

        if (
            referrer.email &&
            String(referrer.email).trim().toLowerCase() === email
        ) {
            throw withStatus(
                "Não pode recomendar o seu próprio email.",
                400
            );
        }

        const existingAccount = await Client.findOne({
            where: { email }
        });

        if (existingAccount) {
            throw withStatus(
                "Este email já tem conta na plataforma.",
                400
            );
        }

        const duplicate = await Recommendation.findOne({
            where: {
                client_id: clientId,
                email
            }
        });

        if (duplicate) {
            throw withStatus(
                "Já recomendou este email.",
                400
            );
        }

        let token = "";

        do {
            token = crypto.randomBytes(24).toString("hex");
        } while (
            await Recommendation.findOne({ where: { token } })
        );

        const recommendation = await Recommendation.create({
            client_id: clientId,
            name,
            email,
            token
        });

        const signupUrl = this.signupUrl(token);

        let emailSent = false;

        try {

            const result = await emailService.sendRecommendationInvite({
                to: email,
                name,
                referrerName: referrer.name,
                signupUrl
            });

            emailSent = result.sent;

        } catch (error) {

            console.error(
                "Falha ao enviar convite por email:",
                error.message
            );
        }

        return {
            recommendation: this.serialize(recommendation),
            signup_url: signupUrl,
            email_sent: emailSent
        };
    }

    async resolveInvite(token) {

        if (!token) {
            throw withStatus("Convite inválido.", 400);
        }

        const recommendation = await Recommendation.findOne({
            where: { token },
            include: [
                {
                    model: Client,
                    as: "referrer",
                    attributes: ["id", "name"]
                }
            ]
        });

        if (!recommendation) {
            throw withStatus("Convite não encontrado.", 404);
        }

        if (recommendation.recommended_client_id) {
            throw withStatus("Este convite já foi utilizado.", 410);
        }

        return {
            name: recommendation.name,
            email: recommendation.email,
            referrer_name: recommendation.referrer?.name || null
        };
    }

    async acceptInvite(token, client) {

        if (!token || !client?.id) {
            return null;
        }

        const recommendation = await Recommendation.findOne({
            where: { token }
        });

        if (!recommendation || recommendation.recommended_client_id) {
            return null;
        }

        await recommendation.update({
            recommended_client_id: client.id,
            accepted_at: new Date()
        });

        return recommendation;
    }
}

export default new RecommendationService();
