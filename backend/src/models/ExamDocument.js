import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const ExamDocument = sequelize.define(
    "ExamDocument",
    {
        id: {
            type: DataTypes.INTEGER,
            autoIncrement: true,
            primaryKey: true
        },

        exam_id: {
            type: DataTypes.INTEGER,
            allowNull: false
        },

        file_name: {
            type: DataTypes.STRING(255),
            allowNull: false
        },

        original_name: {
            type: DataTypes.STRING(255),
            allowNull: false
        },

        file_path: {
            type: DataTypes.STRING(500),
            allowNull: false
        },

        file_type: {
            type: DataTypes.STRING(100),
            allowNull: false
        },

        file_size: {
            type: DataTypes.BIGINT,
            allowNull: true
        },

        pages: {
            type: DataTypes.INTEGER,
            allowNull: true
        },

        document_type: {
            type: DataTypes.ENUM(
                "exam",
                "answer_key"
            ),
            allowNull: false,
            defaultValue: "exam"
        },

        parsed_answers: {
            type: DataTypes.TEXT,
            allowNull: true
        },

        status: {
            type: DataTypes.ENUM(
                "uploaded",
                "processing",
                "processed",
                "failed"
            ),
            allowNull: false,
            defaultValue: "uploaded"
        }
    },
    {
        tableName: "exam_documents",
        timestamps: true,
        underscored: true
    }
);

export default ExamDocument;