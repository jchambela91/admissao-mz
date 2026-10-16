import fs from "fs";
import StudyMaterialService from "../services/studyMaterialService.js";


class StudyMaterialController {

    // ==================================================
    // ADMIN
    // ==================================================

    async create(req, res) {
        try {
            const data = req.body || {};

            // Se veio ficheiro → PDF; senão → link.
            const material = req.file
                ? await StudyMaterialService.createWithFile(data, req.file)
                : await StudyMaterialService.createWithLink(data);

            return res.status(201).json({
                success: true,
                message: "Material criado com sucesso",
                material
            });
        } catch (error) {
            return res.status(400).json({
                success: false,
                message: error.message
            });
        }
    }

    async indexAdmin(req, res) {
        try {
            const materials = await StudyMaterialService.findAllAdmin({
                subject_id: req.query.subject_id,
                status: req.query.status
            });

            return res.json({ success: true, materials });
        } catch (error) {
            return res.status(500).json({
                success: false,
                message: error.message
            });
        }
    }

    async update(req, res) {
        try {
            const material = await StudyMaterialService.update(
                req.params.id,
                req.body || {}
            );

            return res.json({
                success: true,
                message: "Material actualizado",
                material
            });
        } catch (error) {
            return res.status(400).json({
                success: false,
                message: error.message
            });
        }
    }

    async remove(req, res) {
        try {
            await StudyMaterialService.remove(req.params.id);

            return res.json({
                success: true,
                message: "Material removido"
            });
        } catch (error) {
            return res.status(404).json({
                success: false,
                message: error.message
            });
        }
    }

    // ==================================================
    // ALUNO
    // ==================================================

    async indexStudent(req, res) {
        try {
            const clientId = req.client.id;
            const subjectId = req.params.subjectId;

            const materials = await StudyMaterialService.findForStudent(
                subjectId,
                clientId
            );

            return res.json({ success: true, materials });
        } catch (error) {
            return res.status(500).json({
                success: false,
                message: error.message
            });
        }
    }

    async markOpened(req, res) {
        try {
            const clientId = req.client.id;

            const result = await StudyMaterialService.markOpened(
                req.params.id,
                clientId
            );

            return res.json({ success: true, ...result });
        } catch (error) {
            return res.status(400).json({
                success: false,
                message: error.message
            });
        }
    }

    async progress(req, res) {
        try {
            const clientId = req.client.id;
            const subjectId = req.params.subjectId;

            const progress = await StudyMaterialService.getSubjectProgress(
                subjectId,
                clientId
            );

            return res.json({ success: true, progress });
        } catch (error) {
            return res.status(500).json({
                success: false,
                message: error.message
            });
        }
    }

    async download(req, res) {
        try {
            const info = await StudyMaterialService.resolveFilePath(
                req.params.id
            );

            // Content-Disposition com o nome original,
            // com aspas para nomes com espaços/acentos.
            const safeName = info.originalName.replace(/"/g, "'");

            res.setHeader(
                "Content-Disposition",
                `inline; filename="${safeName}"`
            );
            res.setHeader("Content-Type", "application/pdf");

            const stream = fs.createReadStream(info.absolutePath);
            stream.pipe(res);
        } catch (error) {
            return res.status(404).json({
                success: false,
                message: error.message
            });
        }
    }

}


export default new StudyMaterialController();
