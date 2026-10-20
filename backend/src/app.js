import express from "express";
import cors from "cors";
import path from "path";
import jwt from "jsonwebtoken";
import routes from "./routes/index.js"
import studentAnswerRoutes from "./routes/studentAnswerRoutes.js";

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({extended: true}));

// ======================================================
// /uploads — controlo de acesso
//
// O directório src/uploads guarda coisas com níveis de
// confiança diferentes:
//   - imagens de questões (raiz) — os alunos veem-no
//     durante o exame, têm de ficar públicas;
//   - fotos de perfil (raiz) — admin;
//   - PDFs de exames e GABARITOS (subdirs exams/ e
//     bulk/) — NUNCA podem ser públicos (o gabarito
//     seria uma fuga de respostas com filename adivinhável).
//
// Os alunos acedem ao enunciado pela rota autenticada
// GET /api/exams/:examId/document. Isto bloqueia o
// subdir exams/ sem token de admin e mantém o resto
// legítimo como estava.
// ======================================================
const uploadsGuard = (req, res, next) => {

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
