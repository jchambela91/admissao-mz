import multer from "multer";
import path from "path";
import fs from "fs";

// =====================================================
// UPLOAD DE MATERIAIS DE ESTUDO
// Ficam em src/uploads/study-materials (fora do subdir
// exams/, que o uploadsGuard bloqueia). O aluno acede
// pela rota autenticada GET /api/study-material/:id/file.
// =====================================================

const uploadPath = path.resolve("src/uploads/study-materials");

if (!fs.existsSync(uploadPath)) {
    fs.mkdirSync(uploadPath, { recursive: true });
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadPath);
    },

    filename: (req, file, cb) => {
        const uniqueName =
            Date.now() + "-" + Math.round(Math.random() * 1e9);
        const extension = path.extname(file.originalname);

        cb(null, uniqueName + extension);
    }
});

const fileFilter = (req, file, cb) => {
    const isPdf =
        file.mimetype === "application/pdf" ||
        path.extname(file.originalname).toLowerCase() === ".pdf";

    if (!isPdf) {
        return cb(
            new Error("Apenas ficheiros PDF são permitidos"),
            false
        );
    }

    cb(null, true);
};

const studyMaterialUpload = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: 30 * 1024 * 1024
    }
});

export default studyMaterialUpload;
