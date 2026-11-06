import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const Exam = sequelize.define(
    "Exam",
    {
        id: {
            type: DataTypes.INTEGER,
            autoIncrement: true,
            primaryKey: true
        },

        university_id: {
            type: DataTypes.INTEGER,
            allowNull: false
        },

        subject_id: {
            type: DataTypes.INTEGER,
            allowNull: false
        },

        title: {
            type: DataTypes.STRING(180),
            allowNull: false
        },

        year: {
            type: DataTypes.INTEGER,
            allowNull: false
        },

        exam_type: {
            type: DataTypes.ENUM(
                "admission",
                "mock",
                "practice"
            ),
            allowNull: false,
            defaultValue: "admission"
        },

        duration_minutes: {
            type: DataTypes.INTEGER,
            allowNull: true
        },

        total_marks: {
            type: DataTypes.DECIMAL(6, 2),
            allowNull: true
        },

        total_questions: {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 0
        },

        status: {
            type: DataTypes.ENUM(
                "draft",
                "processing",
                "review",
                "published",
                "failed",
                "inactive"
            ),
            allowNull: false,
            defaultValue: "draft"
        },

        // Existe só para venda dos PDFs resolvidos: publica sem
        // questões e fica fora das listas de treino.
        catalog_only: {
            type: DataTypes.BOOLEAN,
            allowNull: false,
            defaultValue: false
        },

        description: {
            type: DataTypes.TEXT,
            allowNull: true
        }
    },
    {
        tableName: "exams",
        timestamps: true,
        underscored: true
    }
);

export default Exam;
