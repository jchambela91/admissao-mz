import jwt from "jsonwebtoken";

const clientAuthMiddleware = (req, res, next) => {

    try {

        const authHeader = req.headers.authorization;

        if (!authHeader) {
            return res.status(401).json({
                message: "Token não fornecido."
            });
        }

        const parts = authHeader.split(" ");

        if (
            parts.length !== 2 ||
            parts[0] !== "Bearer"
        ) {
            return res.status(401).json({
                message: "Formato do token inválido."
            });
        }

        const token = parts[1];

        const secret = process.env.JWT_SECRET;

        if (!secret) {
            return res.status(500).json({
                message: "JWT_SECRET não configurado."
            });
        }

        const decoded = jwt.verify(
            token,
            secret
        );

        if (decoded.type !== "client") {
            return res.status(403).json({
                message: "Token inválido para cliente."
            });
        }

        req.client = decoded;

        next();

    } catch (error) {

        console.error(error);

        return res.status(401).json({
            message: "Token inválido ou expirado."
        });
    }
};

export default clientAuthMiddleware;