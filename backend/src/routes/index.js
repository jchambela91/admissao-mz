import express from "express";

import authRoutes  from "./authRoutes.js";
import userRoutes from "./userRoutes.js";
import clientRoutes from "./clientRoutes.js";
import accountRoutes from "./accountRoutes.js"
import transactionRoutes from "./transactionRoutes.js";
import universityRoutes from "./universityRoutes.js";
import facultyRoutes from "./facultyRoutes.js";
import courseRoutes from "./courseRoutes.js";
import subjectRoutes from "./subjectRoutes.js";
import topicRoutes  from "./topicRoutes.js";
import questionRoutes from "./questionRoutes.js";
import examRoutes  from "./examRoutes.js";
import examExtractionRoutes from "./examExtractionRoutes.js";
import examQuestionRoutes from "./examQuestionRoutes.js";
import examAttemptRoutes from "./examAttemptRoutes.js";
import studentAnswerRoutes from "./studentAnswerRoutes.js";import clientAuthRoutes  from "./clientAuthRoutes.js"
import reportRoutes from "./reportRoutes.js";
import editalRoutes from "./editalRoutes.js";
import studyMaterialRoutes from "./studyMaterialRoutes.js";
import bulkUploadRoutes from "./bulkUploadRoutes.js";
import contactRoutes from "./contactRoutes.js";
import subscriptionRoutes from "./subscriptionRoutes.js";
import assistantRoutes from "./assistantRoutes.js";
import panelRoutes from "./panelRoutes.js";
import downloadUnlockRoutes from "./downloadUnlockRoutes.js";
import frequentPackRoutes from "./frequentPackRoutes.js";
import scholarshipRoutes from "./scholarshipRoutes.js";
import cvRoutes from "./cvRoutes.js";
import publicRoutes from "./publicRoutes.js";
import promoVideoRoutes from "./promoVideoRoutes.js";


const router = express.Router();


router.use("/auth",authRoutes);
router.use("/users",userRoutes);
router.use("/clients",clientRoutes);
router.use("/accounts",accountRoutes);
router.use("/transactions",transactionRoutes)
router.use("/universities",universityRoutes);
router.use("/faculties",facultyRoutes);
router.use("/courses",courseRoutes);
router.use("/subjects",subjectRoutes);
router.use("/topics",topicRoutes);
router.use("/questions",questionRoutes);
router.use("/exams",examRoutes);
router.use("/extraction",examExtractionRoutes);
router.use("/exam-questions",examQuestionRoutes);
router.use("/exam-attempts",examAttemptRoutes);
router.use("/student-answers",studentAnswerRoutes);
router.use("/client-auth",clientAuthRoutes);
router.use("/reports",reportRoutes);
router.use("/editais",editalRoutes);
router.use("/study-material",studyMaterialRoutes);
router.use("/bulk-upload",bulkUploadRoutes);
router.use("/contact",contactRoutes);
router.use("/subscriptions",subscriptionRoutes);
router.use("/assistant",assistantRoutes);
router.use("/panels",panelRoutes);
router.use("/download-unlocks",downloadUnlockRoutes);
router.use("/frequent-packs",frequentPackRoutes);
router.use("/scholarships",scholarshipRoutes);
router.use("/cv",cvRoutes);
router.use("/public",publicRoutes);
router.use("/promo-videos",promoVideoRoutes);





export default router;
