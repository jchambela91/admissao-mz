import express from "express";
import FrequentPackController from "../controllers/frequentPackController.js";
import clientAuthMiddleware from "../middleware/clientAuthMiddleware.js";

const router = express.Router();

// Aluno autenticado: catálogo e download do ZIP (35 MT,
// validado pelo administrador em /download-unlocks).
router.get("/", clientAuthMiddleware, FrequentPackController.index.bind(FrequentPackController));
router.get("/:key/download", clientAuthMiddleware, FrequentPackController.download.bind(FrequentPackController));

export default router;
