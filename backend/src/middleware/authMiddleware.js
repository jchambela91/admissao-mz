import jwt from "jsonwebtoken";
import adminSessionService from "../services/adminSessionService.js";

/*
 * ======================================================
 * AUTENTICAÇÃO ADMINISTRATIVA
 * ======================================================
 *
 * Antes bastava um JWT válido. Agora o token tem de ter um `jti`
 * com sessão ativa em admin_sessions:
 *
 *   1. assinatura e expiração do JWT;
 *   2. sessão existente, não revogada e dentro do limite absoluto;
 *   3. sem inatividade superior a ADMIN_IDLE_MINUTES.
 *
 * O passo 3 é o que faz o servidor encerrar a sessão depois de o PC
 * ter estado desligado — o browser não é a única defesa.
 */

const unauthorized = (res, message, code) =>
    res.status(401).json({
        success: false,
        code,
        message
    });

const authMiddleware = async (req, res, next) => {
    const authHeader = req.headers.authorization;

    if (!authHeader) {
        return unauthorized(
            res,
            "Token não fornecido.",
            "TOKEN_MISSING"
        );
    }

    const parts = authHeader.split(" ");

    if (parts.length !== 2) {
        return unauthorized(
            res,
            "Token inválido.",
            "TOKEN_INVALID"
        );
    }

    const [scheme, token] = parts;

    if (!/^Bearer$/i.test(scheme)) {
        return unauthorized(
            res,
            "Formato do token inválido.",
            "TOKEN_INVALID"
        );
    }

    let decoded;

    try {
        decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );
    } catch (error) {
        return unauthorized(
            res,
            "Token inválido ou expirado.",
            "TOKEN_INVALID"
        );
    }

    /*
     * Tokens de cliente não têm jti e nunca devem abrir rotas de
     * administração — antes passavam a autenticação e só eram
     * travados pelo roleMiddleware.
     */
    if (!decoded.jti || decoded.type === "client") {
        return unauthorized(
            res,
            "Sessão inválida. Inicie sessão novamente.",
            "SESSION_UNKNOWN"
        );
    }

    try {
        const session = await adminSessionService.assertActive(
            decoded.jti
        );

        await adminSessionService.touch(session);

        req.user = {
            id: decoded.id,
            role_id: decoded.role_id,
            jti: decoded.jti
        };

        return next();

    } catch (error) {
        return unauthorized(
            res,
            error.message || "Sessão inválida.",
            error.code || "SESSION_UNKNOWN"
        );
    }
};

export default authMiddleware;
