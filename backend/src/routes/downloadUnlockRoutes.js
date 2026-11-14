import express from "express";
import DownloadUnlockController from "../controllers/downloadUnlockController.js";
import clientAuthMiddleware from "../middleware/clientAuthMiddleware.js";
import authMiddleware from "../middleware/authMiddleware.js";
import roleMiddleware from "../middleware/roleMiddleware.js";

const router = express.Router();

// Aluno autenticado
router.get("/my", clientAuthMiddleware, DownloadUnlockController.mine.bind(DownloadUnlockController));
router.post("/", clientAuthMiddleware, DownloadUnlockController.request.bind(DownloadUnlockController));

// Administração
router.get("/", authMiddleware, roleMiddleware(1), DownloadUnlockController.index.bind(DownloadUnlockController));
router.post("/:id/decide", authMiddleware, roleMiddleware(1), DownloadUnlockController.decide.bind(DownloadUnlockController));

export default router;
