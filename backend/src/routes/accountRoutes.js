import express from "express"
import accountController from "../controllers/accountController.js"
import authMiddleware from "../middleware/authMiddleware.js"

const router = express.Router()
router.use(authMiddleware)

router.get("/",accountController.index)
router.post("/",accountController.store)
router.put("/:id",accountController.update)
router.delete("/:id",accountController.destroy)

export default router