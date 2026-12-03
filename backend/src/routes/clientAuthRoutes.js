import express from "express";

import clientAuthController from "../controllers/clientAuthController.js";
import recommendationController from "../controllers/recommendationController.js";
import clientAuthMiddleware from "../middleware/clientAuthMiddleware.js";

const router = express.Router();


// Cadastro público (envia código por email ou SMS)
router.post("/register",clientAuthController.register);
router.post("/register/verify",clientAuthController.verifyRegistration.bind(clientAuthController));
router.post("/register/resend",clientAuthController.resendRegistration.bind(clientAuthController));

// Login público (email/telemóvel + password)
router.post("/login",clientAuthController.login);

// Login por telemóvel com código SMS
router.post("/otp/request",clientAuthController.requestOtp.bind(clientAuthController));
router.post("/otp/verify",clientAuthController.verifyOtp.bind(clientAuthController));

// Dados do cliente autenticado
router.get("/me",clientAuthMiddleware,clientAuthController.me);
// Atualizar dados do cliente autenticado
router.put("/me",clientAuthMiddleware,clientAuthController.updateMe);

// Convite de recomendação (público, aberto pelo link de cadastro)
router.get("/recommendations/invite/:token",recommendationController.invite);

// Recomendações do cliente autenticado
router.get("/recommendations",clientAuthMiddleware,recommendationController.list);
router.post("/recommendations",clientAuthMiddleware,recommendationController.create);

export default router;