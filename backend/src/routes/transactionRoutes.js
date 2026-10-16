import express from "express";
import transactionController from "../controllers/transactionController.js"
import authMiddleware from "../middleware/authMiddleware.js"

const router = express.Router()

router.use(authMiddleware)

router.get("/",transactionController.index)
router.get("/report", transactionController.report);
router.get("/report/pdf", transactionController.reportPdf);
router.get("/report/excel", transactionController.reportExcel);
router.post("/income",transactionController.income)
router.post("/expense",transactionController.expense)
router.patch("/:id/cancel", transactionController.cancel);


export default router