import multer from "multer";
import path from "path";
import fs from "fs";


// =====================================================
// UPLOAD DO EXCEL DE EXAMES
// Um único ficheiro .xlsx com todos os exames,
// questões, alíneas (A–E) e respostas.
// =====================================================

const uploadPath = path.resolve("src/uploads/exams-excel");

if (!fs.existsSync(uploadPath)) {
    fs.mkdirSync(uploadPath, { recursive: true });
}


const storage = multer.diskStorage({

    destination: (req, file, cb) => {
        cb(null, uploadPath);
    },

    filename: (req, file, cb) => {
        const uniqueName =
            Date.now() + "-" + Math.round(Math.random() * 1E9);

        cb(null, uniqueName + path.extname(file.originalname));
    }

});


const fileFilter = (req, file, cb) => {

    const extension =
        path.extname(file.originalname || "").toLowerCase();

    const mime = String(file.mimetype || "").toLowerCase();

    const isExcel =
        extension === ".xlsx" ||
        mime === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

    if (!isExcel) {

        return cb(
            new Error(
                "Apenas ficheiros Excel .xlsx são permitidos. " +
                "No Excel/LibreOffice, use \"Guardar como\" → .xlsx."
            ),
            false
        );

    }

    cb(null, true);
};


const examExcelUpload = multer({

    storage,
    fileFilter,

    limits: {
        fileSize: 15 * 1024 * 1024
    }

});

export default examExcelUpload;
