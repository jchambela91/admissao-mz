import express from "express";

import clientController from "../controllers/clientController.js";
import authMiddleware from "../middleware/authMiddleware.js";


const router = express.Router();
router.use(authMiddleware);


router.post("/",clientController.create);
router.get("/",clientController.index);
router.put("/:id",clientController.update);
router.delete("/:id",clientController.destroy);


export default router;