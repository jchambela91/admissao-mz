import multer from "multer";
import path from "path";
import fs from "fs";


// Os editais são documentos PUBLICOS do website
// (abrem no navegador sem login), por isso ficam em
// src/uploads/editais — fora do subdir exams/ que o
// uploadsGuard do app.js bloqueia.
const uploadPath =
    path.resolve(
        "src/uploads/editais"
    );


if (!fs.existsSync(uploadPath)) {

    fs.mkdirSync(
        uploadPath,
        {
            recursive: true
        }
    );

}


const storage =
    multer.diskStorage({

        destination:
            (
                req,
                file,
                cb
            ) => {

                cb(
                    null,
                    uploadPath
                );

            },


        filename:
            (
                req,
                file,
                cb
            ) => {

                const uniqueName =
                    Date.now() +
                    "-" +
                    Math.round(
                        Math.random() *
                        1E9
                    );


                const extension =
                    path.extname(
                        file.originalname
                    );


                cb(
                    null,
                    uniqueName + extension
                );

            }

    });


const fileFilter =
    (
        req,
        file,
        cb
    ) => {

        const isPdf =
            file.mimetype === "application/pdf" ||
            path
                .extname(file.originalname)
                .toLowerCase() === ".pdf";


        if (!isPdf) {

            return cb(
                new Error(
                    "Apenas ficheiros PDF são permitidos"
                ),
                false
            );

        }


        cb(
            null,
            true
        );

    };


const editalUpload =
    multer({

        storage,
        fileFilter,

        limits: {
            fileSize:
                30 * 1024 * 1024
        }

    });


export default editalUpload;
