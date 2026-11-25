import fs from "fs";

import ExamExcelImportService from "../services/examExcelImportService.js";


class ExamExcelController {

    // =================================================
    // IMPORTAR EXCEL DE EXAMES
    // =================================================

    async importExcel(req, res) {

        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "Escolha o ficheiro Excel (.xlsx) dos exames."
            });
        }


        try {

            const report =
                await ExamExcelImportService.importFile(
                    req.file.path,
                    {
                        publish:
                            req.body?.publish === "1" ||
                            req.body?.publish === true
                    }
                );


            const message =
                `${report.exames_criados} exame(s) criado(s), ` +
                `${report.exames_atualizados} atualizado(s), ` +
                `${report.questoes_importadas} questão(ões) importada(s).`;


            return res.status(201).json({
                success: true,
                message,
                report
            });

        } catch (error) {

            return res.status(400).json({
                success: false,
                message: error.message
            });

        } finally {

            // O ficheiro já foi lido; não fica acumulado no servidor.
            fs.promises.unlink(req.file.path).catch(() => {});

        }

    }


    // =================================================
    // MODELO .XLSX
    // =================================================

    async template(req, res) {

        try {

            const buffer =
                await ExamExcelImportService.buildTemplate();


            res.set("Content-Type",
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            );

            res.set(
                "Content-Disposition",
                "attachment; filename=\"modelo-exames.xlsx\""
            );

            res.set("Content-Length", String(buffer.length));

            return res.send(buffer);

        } catch (error) {

            return res.status(500).json({
                success: false,
                message: error.message
            });

        }

    }

}


export default new ExamExcelController();
