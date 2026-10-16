import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const ExtractedQuestion = sequelize.define(
    "ExtractedQuestion",
    {
        id: {
            type: DataTypes.INTEGER,
            autoIncrement: true,
            primaryKey: true
        },

        extraction_job_id: {
            type: DataTypes.INTEGER,
            allowNull: false
        },

        exam_id: {
            type: DataTypes.INTEGER,
            allowNull: false
        },

        topic_id: {
            type: DataTypes.INTEGER,
            allowNull: true
        },

        question_number: {
            type: DataTypes.INTEGER,
            allowNull: true
        },

        statement: {
            type: DataTypes.TEXT,
            allowNull: false
        },

        difficulty: {
            type: DataTypes.ENUM(
                "easy",
                "medium",
                "hard"
            ),
            allowNull: true
        },

        explanation: {
            type: DataTypes.TEXT,
            allowNull: true
        },

        page_number: {
            type: DataTypes.INTEGER,
            allowNull: true
        },

        image: {
            type: DataTypes.STRING(500),
            allowNull: true
        },

        confidence: {
            type: DataTypes.DECIMAL(5, 4),
            allowNull: true
        },

        status: {
            type: DataTypes.ENUM(
                "pending",
                "approved",
                "rejected"
            ),
            allowNull: false,
            defaultValue: "pending"
        },

        approved_question_id: {
            type: DataTypes.INTEGER,
            allowNull: true
        }
    },
    {
        tableName: "extracted_questions",
        timestamps: true,
        underscored: true
    }
);

export default ExtractedQuestion;