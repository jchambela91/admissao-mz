import express from "express";
import PanelController from "../controllers/panelController.js";
import authMiddleware from "../middleware/authMiddleware.js";
import clientAuthMiddleware from "../middleware/clientAuthMiddleware.js";
import roleMiddleware from "../middleware/roleMiddleware.js";

const router = express.Router();

// Público — preços e disponibilidade dos painéis.
router.get("/", PanelController.config.bind(PanelController));

// Aluno autenticado.
router.get("/me", clientAuthMiddleware, PanelController.status.bind(PanelController));
router.post("/:panel/payments", clientAuthMiddleware, PanelController.pay.bind(PanelController));
router.post("/:panel/payments/:reference/confirm", clientAuthMiddleware, PanelController.confirm.bind(PanelController));

// Administração.
router.get("/admin/accesses", authMiddleware, roleMiddleware(1), PanelController.adminAccesses.bind(PanelController));
router.post("/admin/accesses/:id/confirm", authMiddleware, roleMiddleware(1), PanelController.adminConfirm.bind(PanelController));
router.put("/admin/settings/:panel", authMiddleware, roleMiddleware(1), PanelController.updateSetting.bind(PanelController));

export default router;
