import {
    Edital,
    University
} from "../models/index.js";

import fs from "fs";


class EditalService {

    // ==================================================
    // CRIAR (upload de PDF no admin)
    // ==================================================

    async upload(
        universityId,
        file,
        title
    ) {

        if (!file) {
            throw new Error(
                "O ficheiro PDF do edital é obrigatório"
            );
        }


        const university =
            await University.findByPk(
                universityId
            );


        if (!university) {

            // Remove o ficheiro já guardado pelo
            // multer para não deixar órfãos em disco.
            fs.unlink(
                file.path,
                () => {}
            );

            throw new Error(
                "Universidade não encontrada"
            );

        }


        const finalTitle =
            (title || "").trim() ||
            file.originalname;


        return await Edital.create({
            university_id:
                university.id,

            title: finalTitle,

            file_name:
                file.filename,

            original_name:
                file.originalname,

            file_path:
                file.path,

            file_type:
                file.mimetype,

            file_size:
                file.size
        });

    }


    // ==================================================
    // LISTAR (público — website público)
    // ==================================================

    async findAll(
        universityId = null
    ) {

        const where =
            universityId
                ? {
                    university_id:
                        universityId
                }
                : {};


        return await Edital.findAll({
            where,

            include: [
                {
                    model: University,
                    as: "university",

                    attributes: [
                        "id",
                        "name",
                        "short_name"
                    ]
                }
            ],

            order: [
                ["id", "DESC"]
            ]

        });

    }


    // ==================================================
    // REMOVER (admin)
    // ==================================================

    async remove(id) {

        const edital =
            await Edital.findByPk(id);


        if (!edital) {
            throw new Error(
                "Edital não encontrado"
            );
        }


        await edital.destroy();


        // Remove o PDF do disco depois do registo.
        fs.unlink(
            edital.file_path,
            () => {}
        );


        return true;

    }

}


export default new EditalService();
