import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { Op } from "sequelize";

import {
    StudyMaterial,
    StudentProgress,
    Subject,
    Topic
} from "../models/index.js";

// Raiz do backend — torna a resolução de caminhos
// independente do cwd de onde o servidor foi lançado.
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BACKEND_ROOT = path.resolve(__dirname, "../..");


class StudyMaterialService {

    // ==================================================
    // ADMIN — CRIAR (upload de PDF)
    // ==================================================

    async createWithFile(data, file) {

        if (!file) {
            throw new Error("O ficheiro PDF é obrigatório");
        }

        const subject = await Subject.findByPk(data.subject_id);

        if (!subject) {
            // Remove o ficheiro já guardado pelo multer.
            fs.unlink(file.path, () => {});
            throw new Error("Disciplina não encontrada");
        }

        if (data.topic_id) {
            const topic = await Topic.findByPk(data.topic_id);
            if (!topic) {
                fs.unlink(file.path, () => {});
                throw new Error("Tópico não encontrado");
            }
        }

        const material = await StudyMaterial.create({
            subject_id: subject.id,
            topic_id: data.topic_id || null,
            title: data.title,
            description: data.description || null,
            type: "pdf",
            external_url: null,
            file_name: file.filename,
            original_name: file.originalname,
            file_path: file.path,
            file_type: file.mimetype,
            file_size: file.size,
            status: data.status === "inactive" ? "inactive" : "active"
        });

        return material;
    }

    // ==================================================
    // ADMIN — CRIAR (link externo)
    // ==================================================

    async createWithLink(data) {

        if (!data.title) {
            throw new Error("O título é obrigatório");
        }

        if (!data.external_url) {
            throw new Error("O URL do link é obrigatório");
        }

        const subject = await Subject.findByPk(data.subject_id);
        if (!subject) {
            throw new Error("Disciplina não encontrada");
        }

        if (data.topic_id) {
            const topic = await Topic.findByPk(data.topic_id);
            if (!topic) {
                throw new Error("Tópico não encontrado");
            }
        }

        const material = await StudyMaterial.create({
            subject_id: subject.id,
            topic_id: data.topic_id || null,
            title: data.title,
            description: data.description || null,
            type: "link",
            external_url: data.external_url,
            file_name: null,
            original_name: null,
            file_path: null,
            file_type: null,
            file_size: null,
            status: data.status === "inactive" ? "inactive" : "active"
        });

        return material;
    }

    // ==================================================
    // ADMIN — LISTAR (tudo, com filtros opcionais)
    // ==================================================

    async findAllAdmin(filters = {}) {

        const where = {};

        if (filters.subject_id) {
            where.subject_id = filters.subject_id;
        }

        if (filters.status) {
            where.status = filters.status;
        }

        return await StudyMaterial.findAll({
            where,
            include: [
                { model: Subject, as: "subject", attributes: ["id", "name"] },
                { model: Topic, as: "topic", attributes: ["id", "name"] }
            ],
            order: [["id", "DESC"]]
        });
    }

    // ==================================================
    // ADMIN — ACTUALIZAR (título/desc/status/tópico)
    // ==================================================

    async update(id, data) {

        const material = await StudyMaterial.findByPk(id);

        if (!material) {
            throw new Error("Material não encontrado");
        }

        if (data.topic_id) {
            const topic = await Topic.findByPk(data.topic_id);
            if (!topic) {
                throw new Error("Tópico não encontrado");
            }
        }

        await material.update({
            title: data.title ?? material.title,
            description: data.description ?? material.description,
            topic_id: data.topic_id !== undefined ? data.topic_id : material.topic_id,
            status: data.status ?? material.status
        });

        return material;
    }

    // ==================================================
    // ADMIN — REMOVER
    // ==================================================

    async remove(id) {

        const material = await StudyMaterial.findByPk(id);

        if (!material) {
            throw new Error("Material não encontrado");
        }

        // Apaga registo (o CASCADE limpa o progresso associado).
        await material.destroy();

        if (material.file_path) {
            fs.unlink(material.file_path, () => {});
        }

        return true;
    }

    // ==================================================
    // ALUNO — LISTAR materiais activos de uma disciplina
    // Devolve cada material com o flag "opened" do aluno.
    // ==================================================

    async findForStudent(subjectId, clientId) {

        const materials = await StudyMaterial.findAll({
            where: {
                subject_id: subjectId,
                status: "active"
            },
            include: [
                { model: Topic, as: "topic", attributes: ["id", "name"] }
            ],
            order: [["id", "ASC"]]
        });

        // Quais já foram abertos por este aluno.
        const openedRows = await StudentProgress.findAll({
            where: {
                client_id: clientId,
                subject_id: subjectId
            },
            attributes: ["study_material_id"]
        });

        const openedSet = new Set(
            openedRows.map((r) => r.study_material_id)
        );

        return materials.map((m) => ({
            id: m.id,
            subject_id: m.subject_id,
            topic_id: m.topic_id,
            title: m.title,
            description: m.description,
            type: m.type,
            external_url: m.external_url,
            original_name: m.original_name,
            file_size: m.file_size,
            topic: m.topic ? { id: m.topic.id, name: m.topic.name } : null,
            // URL de descarga/abertura pela rota autenticada.
            file_url: m.type === "pdf"
                ? `/api/study-material/${m.id}/file`
                : null,
            opened: openedSet.has(m.id)
        }));
    }

    // ==================================================
    // ALUNO — MARCAR material como aberto (progresso)
    // Idempotente: se já aberto, não duplica.
    // ==================================================

    async markOpened(materialId, clientId) {

        const material = await StudyMaterial.findByPk(materialId);

        if (!material) {
            throw new Error("Material não encontrado");
        }

        if (material.status !== "active") {
            throw new Error("Material indisponível");
        }

        const [progress, created] = await StudentProgress.findOrCreate({
            where: {
                client_id: clientId,
                study_material_id: materialId
            },
            defaults: {
                client_id: clientId,
                study_material_id: materialId,
                subject_id: material.subject_id,
                opened_at: new Date()
            }
        });

        return { created };
    }

    // ==================================================
    // ALUNO — PROGRESSO de uma disciplina
    // percentual = materiais abertos / materiais totais
    // ==================================================

    async getSubjectProgress(subjectId, clientId) {

        const total = await StudyMaterial.count({
            where: {
                subject_id: subjectId,
                status: "active"
            }
        });

        const opened = await StudentProgress.count({
            where: {
                client_id: clientId,
                subject_id: subjectId
            }
        });

        const percent = total > 0
            ? Math.round((opened / total) * 100)
            : 0;

        return { total, opened, percent };
    }

    // ==================================================
    // ALUNO — RESOLVER caminho do ficheiro (download)
    // ==================================================

    async resolveFilePath(materialId) {

        const material = await StudyMaterial.findByPk(materialId);

        if (!material) {
            throw new Error("Material não encontrado");
        }

        if (material.type !== "pdf" || !material.file_path) {
            throw new Error("Este material não tem ficheiro para descarregar");
        }

        const absolutePath = path.isAbsolute(material.file_path)
            ? material.file_path
            : path.resolve(BACKEND_ROOT, material.file_path);

        if (!fs.existsSync(absolutePath)) {
            throw new Error("Ficheiro do material não encontrado no servidor");
        }

        return {
            absolutePath,
            originalName: material.original_name || "material.pdf"
        };
    }

}


export default new StudyMaterialService();
