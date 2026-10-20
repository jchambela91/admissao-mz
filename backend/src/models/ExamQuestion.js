import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const ExamQuestion = sequelize.define(
    "ExamQuestion",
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

        question_id: {
            type: DataTypes.INTEGER,
            allowNull: false
        },

        question_number: {
            type: DataTypes.INTEGER,
            allowNull: false
        },

        marks: {
            type: DataTypes.DECIMAL(5, 2),
            allowNull: false,
            defaultValue: 1
        }
    },
    {
        tableName: "exam_questions",
        timestamps: true,
        underscored: true
    }
);

export default ExamQuestion;