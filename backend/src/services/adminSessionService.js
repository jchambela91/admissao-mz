import { Op } from "sequelize";
import { AdminSession } from "../models/index.js";

/*
 * ======================================================
 * POLÍTICA DE SESSÃO ADMINISTRATIVA
 * ======================================================
 *
 * ADMIN_IDLE_MINUTES — tempo máximo sem atividade.
 * ADMIN_SESSION_MAX_HOURS — limite absoluto da sessão, mesmo
 *   com o utilizador a trabalhar (defesa contra um token que
 *   nunca seria revogado).
 *
 * O frontend usa os mesmos valores (frontend/src/utils/adminSession.js),
 * mas quem manda é o servidor: se o browser estiver errado, a API
 * continua a recusar o token.
 */

const DEFAULT_IDLE_MINUTES = 15;
const DEFAULT_MAX_HOURS = 8;

// Atualização de last_seen_at no máximo uma vez por minuto,
// para não escrever na BD a cada pedido.
const TOUCH_INTERVAL_MS = 60 * 1000;

const readNumber = (value, fallback) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

class AdminSessionService {

    idleMs() {
        return readNumber(
            process.env.ADMIN_IDLE_MINUTES,
            DEFAULT_IDLE_MINUTES
        ) * 60 * 1000;
    }

    maxMs() {
        return readNumber(
            process.env.ADMIN_SESSION_MAX_HOURS,
            DEFAULT_MAX_HOURS
        ) * 60 * 60 * 1000;
    }

    async create(userId, { tokenId, ip, userAgent }) {
        const now = new Date();

        return AdminSession.create({
            user_id: userId,
            token_id: tokenId,
            ip: ip ? String(ip).slice(0, 64) : null,
            user_agent: userAgent ? String(userAgent).slice(0, 255) : null,
            last_seen_at: now,
            expires_at: new Date(now.getTime() + this.maxMs())
        });
    }

    /**
     * Valida o `jti` de um token. Lança um erro com `code` para o
     * middleware devolver 401 com um motivo claro.
     */
    async assertActive(tokenId) {
        if (!tokenId) {
            const error = new Error("Sessão inválida.");
            error.code = "SESSION_UNKNOWN";
            throw error;
        }

        const session = await AdminSession.findOne({
            where: { token_id: tokenId }
        });

        if (!session) {
            const error = new Error("Sessão inválida.");
            error.code = "SESSION_UNKNOWN";
            throw error;
        }

        if (session.revoked_at) {
            const error = new Error("Sessão terminada.");
            error.code = "SESSION_REVOKED";
            throw error;
        }

        const now = Date.now();

        if (new Date(session.expires_at).getTime() <= now) {
            const error = new Error("Sessão expirada.");
            error.code = "SESSION_EXPIRED";
            throw error;
        }

        if (now - new Date(session.last_seen_at).getTime() > this.idleMs()) {
            // A inatividade revoga de vez: reabrir a aba não a ressuscita.
            await session.update({ revoked_at: new Date() });

            const error = new Error("Sessão expirada por inatividade.");
            error.code = "SESSION_IDLE";
            throw error;
        }

        return session;
    }

    async touch(session) {
        const now = Date.now();

        if (now - new Date(session.last_seen_at).getTime() < TOUCH_INTERVAL_MS) {
            return;
        }

        session.last_seen_at = new Date(now);
        await session.save();
    }

    async revoke(tokenId) {
        if (!tokenId) {
            return 0;
        }

        return AdminSession.update(
            { revoked_at: new Date() },
            {
                where: {
                    token_id: tokenId,
                    revoked_at: null
                }
            }
        );
    }

    /**
     * Limpeza oportunista: remove registos antiquíssimos para a
     * tabela não crescer indefinidamente. Chamada no login.
     */
    async purgeOld(days = 30) {
        try {
            const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

            await AdminSession.destroy({
                where: {
                    expires_at: { [Op.lt]: cutoff }
                }
            });
        } catch (error) {
            // Nunca bloquear o login por causa da limpeza.
            console.error("Falha ao limpar sessões antigas:", error.message);
        }
    }
}

export default new AdminSessionService();
