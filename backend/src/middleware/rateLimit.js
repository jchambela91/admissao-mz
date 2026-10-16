// ============================================================
// RATE LIMIT SIMPLES (em memória)
// ============================================================
// Sem dependências externas: guarda contagens por IP numa
// janela fixa. Chega para proteger rotas públicas pontuais
// (formulário de contacto, chat da IA) contra spam.
//
// Uso: router.post("/", rateLimit({ max: 5, windowMs: 60000 }), ...)
// ============================================================

const hits = new Map();

// Limpeza periódica para o mapa não crescer sem limite.
setInterval(() => {

    const now = Date.now();

    for (const [key, entry] of hits) {
        if (entry.resetAt <= now) {
            hits.delete(key);
        }
    }

}, 5 * 60 * 1000).unref?.();


const rateLimit = ({ max = 10, windowMs = 60000 } = {}) => {

    return (req, res, next) => {

        const ip =
            req.headers["x-forwarded-for"]?.split(",")[0]?.trim() ||
            req.socket?.remoteAddress ||
            "unknown";

        const key = `${ip}:${req.baseUrl || ""}`;

        const now = Date.now();

        let entry = hits.get(key);

        if (!entry || entry.resetAt <= now) {
            entry = { count: 0, resetAt: now + windowMs };
            hits.set(key, entry);
        }

        entry.count += 1;

        if (entry.count > max) {

            const retryAfter = Math.ceil(
                (entry.resetAt - now) / 1000
            );

            res.setHeader("Retry-After", String(retryAfter));

            return res.status(429).json({
                success: false,
                message:
                    "Demasiados pedidos. Tente novamente dentro " +
                    `de ${retryAfter} segundo(s).`
            });

        }


        next();

    };

};


export default rateLimit;
