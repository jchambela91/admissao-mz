import express from "express";

import userController  from "../controllers/userController.js";
import upload from "../middleware/uploadMiddleware.js";
import authMiddleware  from "../middleware/authMiddleware.js";


const router = express.Router();

router.post("/",authMiddleware,upload.single("photo"),userController.create);
router.get("/",authMiddleware,userController.index);
router.put("/:id",authMiddleware,upload.single("photo"),userController.update);
router.delete("/:id",authMiddleware,userController.destroy);


export default router;