import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const ExamExtractionJob = sequelize.define(
    "ExamExtractionJob",
    {
        id: {
            type: DataTypes.INTEGER,
            autoIncrement: true,
            primaryKey: true
        },

        exam_document_id: {
            type: DataTypes.INTEGER,
            allowNull: false
        },

        status: {
            type: DataTypes.ENUM(
                "pending",
                "processing",
                "completed",
                "failed"
            ),
            allowNull: false,
            defaultValue: "pending"
        },

        total_pages: {
            type: DataTypes.INTEGER,
            allowNull: true
        },

        processed_pages: {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 0
        },

        total_questions: {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 0
        },

        error_message: {
            type: DataTypes.TEXT,
            allowNull: true
        },

        started_at: {
            type: DataTypes.DATE,
            allowNull: true
        },

        completed_at: {
            type: DataTypes.DATE,
            allowNull: true
        }
    },
    {
        tableName: "exam_extraction_jobs",
        timestamps: true,
        underscored: true
    }
);

export default ExamExtractionJob;