import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

// =====================================================
// PROGRESSO DO ALUNO
// Regista que um aluno abriu/viu um material de estudo.
// Cada linha é um "material aberto". O progresso de uma
// disciplina = materiais abertos / materiais totais.
// =====================================================
const StudentProgress = sequelize.define(
    "StudentProgress",
    {
        id: {
            type: DataTypes.INTEGER,
            autoIncrement: true,
            primaryKey: true
        },

        client_id: {
            type: DataTypes.INTEGER,
            allowNull: false
        },

        study_material_id: {
            type: DataTypes.INTEGER,
            allowNull: false
        },

        subject_id: {
            // Denormalizado para facilitar o cálculo de
            // progresso por disciplina sem JOIN pesado.
            type: DataTypes.INTEGER,
            allowNull: false
        },

        opened_at: {
            type: DataTypes.DATE,
            allowNull: false,
            defaultValue: DataTypes.NOW
        }
    },
    {
        tableName: "student_progress",
        timestamps: true,
        underscored: true
    }
);

export default StudentProgress;
