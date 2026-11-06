import express from "express";
import ScholarshipController from "../controllers/scholarshipController.js";
import authMiddleware from "../middleware/authMiddleware.js";
import clientAuthMiddleware from "../middleware/clientAuthMiddleware.js";
import roleMiddleware from "../middleware/roleMiddleware.js";

const router = express.Router();

// Público — amostra usada na página de apresentação do painel.
router.get("/highlights", ScholarshipController.highlights.bind(ScholarshipController));

// Aluno com acesso pago.
router.get("/me", clientAuthMiddleware, ScholarshipController.overview.bind(ScholarshipController));
router.post("/:id/apply", clientAuthMiddleware, ScholarshipController.apply.bind(ScholarshipController));

// Administração.
router.get("/admin/all", authMiddleware, roleMiddleware(1), ScholarshipController.adminList.bind(ScholarshipController));
router.get("/admin/applications", authMiddleware, roleMiddleware(1), ScholarshipController.applications.bind(ScholarshipController));
router.put("/admin/applications/:id", authMiddleware, roleMiddleware(1), ScholarshipController.updateApplication.bind(ScholarshipController));
router.post("/admin", authMiddleware, roleMiddleware(1), ScholarshipController.create.bind(ScholarshipController));
router.put("/admin/:id", authMiddleware, roleMiddleware(1), ScholarshipController.update.bind(ScholarshipController));
router.delete("/admin/:id", authMiddleware, roleMiddleware(1), ScholarshipController.remove.bind(ScholarshipController));

export default router;
