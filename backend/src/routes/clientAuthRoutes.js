import express from "express";

import clientAuthController from "../controllers/clientAuthController.js";
import clientAuthMiddleware from "../middleware/clientAuthMiddleware.js";

const router = express.Router();


// Cadastro público
router.post("/register",clientAuthController.register);

// Login público
router.post("/login",clientAuthController.login);

// Dados do cliente autenticado
router.get("/me",clientAuthMiddleware,clientAuthController.me);

export default router;