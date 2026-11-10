import express from "express";
import SubscriptionController from "../controllers/subscriptionController.js";
import authMiddleware from "../middleware/authMiddleware.js";
import clientAuthMiddleware from "../middleware/clientAuthMiddleware.js";
import roleMiddleware from "../middleware/roleMiddleware.js";

const router = express.Router();

// Público — planos disponíveis (mensal / quinzenal).
router.get("/plans", SubscriptionController.plans.bind(SubscriptionController));

router.get("/me", clientAuthMiddleware, SubscriptionController.studentSummary.bind(SubscriptionController));
router.post("/me/payments/manual", clientAuthMiddleware, SubscriptionController.requestManualPayment.bind(SubscriptionController));
router.post("/me/payments/mpesa", clientAuthMiddleware, SubscriptionController.startMpesaPayment.bind(SubscriptionController));
router.get("/admin", authMiddleware, roleMiddleware(1), SubscriptionController.adminOverview.bind(SubscriptionController));
router.put("/admin/plan", authMiddleware, roleMiddleware(1), SubscriptionController.updatePlan.bind(SubscriptionController));
router.post("/admin/payments/manual", authMiddleware, roleMiddleware(1), SubscriptionController.adminManualPayment.bind(SubscriptionController));
router.post("/admin/payments/:id/validate", authMiddleware, roleMiddleware(1), SubscriptionController.validatePayment.bind(SubscriptionController));
router.post("/admin/payments/mpesa", authMiddleware, roleMiddleware(1), SubscriptionController.startAdminMpesaPayment.bind(SubscriptionController));

export default router;
