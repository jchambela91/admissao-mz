import express from "express";
import PromoVideoController from "../controllers/promoVideoController.js";
import authMiddleware from "../middleware/authMiddleware.js";
import roleMiddleware from "../middleware/roleMiddleware.js";

const router = express.Router();

// Público — vídeos publicados no website.
router.get("/published", PromoVideoController.published.bind(PromoVideoController));

// Administração.
router.get("/", authMiddleware, roleMiddleware(1), PromoVideoController.index.bind(PromoVideoController));
router.post("/", authMiddleware, roleMiddleware(1), PromoVideoController.create.bind(PromoVideoController));
router.put("/:id", authMiddleware, roleMiddleware(1), PromoVideoController.update.bind(PromoVideoController));
router.delete("/:id", authMiddleware, roleMiddleware(1), PromoVideoController.remove.bind(PromoVideoController));

export default router;
