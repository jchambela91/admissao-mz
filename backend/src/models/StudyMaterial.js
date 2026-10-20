import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

// =====================================================
// MATERIAL DE ESTUDO
// Conteúdo ligado a uma disciplina (e opcionalmente a
// um tópico). Pode ser um PDF carregado pelo admin ou
// um link externo. O aluno marca como "aberto" para
// progresso (ver StudentProgress).
// =====================================================
const StudyMaterial = sequelize.define(
    "StudyMaterial",
    {
        id: {
            type: DataTypes.INTEGER,
            autoIncrement: true,
            primaryKey: true
        },

        subject_id: {
            type: DataTypes.INTEGER,
            allowNull: false
        },

        topic_id: {
            // Opcional — nem todo o material está atrelado
            // a um tópico específico.
            type: DataTypes.INTEGER,
            allowNull: true
        },

        title: {
            type: DataTypes.STRING(200),
            allowNull: false
        },

        description: {
            type: DataTypes.TEXT,
            allowNull: true
        },

        type: {
            // "pdf" (ficheiro carregado) | "link" (URL externo)
            type: DataTypes.ENUM("pdf", "link"),
            allowNull: false,
            defaultValue: "pdf"
        },

        // Para type = "link"
        external_url: {
            type: DataTypes.STRING(500),
            allowNull: true
        },

        // Para type = "pdf"
        file_name: {
            type: DataTypes.STRING(255),
            allowNull: true
        },

        original_name: {
            type: DataTypes.STRING(255),
            allowNull: true
        },

        file_path: {
            type: DataTypes.STRING(500),
            allowNull: true
        },

        file_type: {
            type: DataTypes.STRING(100),
            allowNull: true
        },

        file_size: {
            type: DataTypes.BIGINT,
            allowNull: true
        },

        status: {
            // inactive = oculto do aluno; active = visível
            type: DataTypes.ENUM("active", "inactive"),
            allowNull: false,
            defaultValue: "active"
        }
    },
    {
        tableName: "study_materials",
        timestamps: true,
        underscored: true
    }
);

export default StudyMaterial;
