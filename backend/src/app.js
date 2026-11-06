import express from "express";
import cors from "cors";
import path from "path";
import jwt from "jsonwebtoken";
import routes from "./routes/index.js"
import studentAnswerRoutes from "./routes/studentAnswerRoutes.js";
import adminSessionService from "./services/adminSessionService.js";

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({extended: true}));


const uploadsGuard = async (req, res, next) => {

    // Caminho normalizado, sem query/fragmento, sempre
    // com barras à frente ("exams/../x" -> "x").
    const decoded = decodeURIComponent(req.path || "/");
    const normalized = path.posix.normalize(decoded);

    const underExams =
        normalized === "/exams" ||
        normalized.startsWith("/exams/");

    const underBulk =
        normalized === "/bulk" ||
        normalized.startsWith("/bulk/");

    if (!underExams && !underBulk) {
        return next();
    }

    // Exige admin (role 1) — igual ao roleMiddleware(1)
    // das rotas /api/exams/:id/documents. O token pode
    // vir no header Authorization OU em ?token=, porque
    // os links <a target="_blank"> do painel admin
    // não enviam headers.
    const headerAuth = req.headers.authorization;

    const bearer =
        headerAuth && /^Bearer\s+/i.test(headerAuth)
            ? headerAuth.replace(/^Bearer\s+/i, "")
            : null;

    const queryToken =
        typeof req.query?.token === "string"
            ? req.query.token
            : null;

    for (const candidate of [bearer, queryToken]) {
        if (!candidate) {
            continue;
        }

        try {
            const decoded =
                jwt.verify(candidate, process.env.JWT_SECRET);

            if (Number(decoded?.role_id) === 1) {
                /*
                 * O download de um PDF também respeita a sessão: um
                 * link ?token= copiado deixa de funcionar depois do
                 * logout ou da inatividade.
                 */
                const session =
                    await adminSessionService.assertActive(decoded.jti);

                await adminSessionService.touch(session);

                return next();
            }
        } catch (error) {
            // token inválido/expirado — tenta o próximo
        }
    }

    return res.status(403).json({
        message: "Acesso negado a documentos de exames e brochuras."
    });
};

app.use("/uploads", uploadsGuard, express.static("src/uploads"));

app.use("/api",routes);
app.use("/api/v1/student-answers",studentAnswerRoutes);

app.get("/", (req, res) => {

    res.json({

        message:
            "Client Manager API funcionando!"

    });

});


export default app;
