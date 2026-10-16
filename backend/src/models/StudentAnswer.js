import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const StudentAnswer = sequelize.define(
    "StudentAnswer",
    {
        id: {
            type: DataTypes.INTEGER,
            autoIncrement: true,
            primaryKey: true
        },

        exam_attempt_id: {
            type: DataTypes.INTEGER,
            allowNull: false
        },

        exam_question_id: {
            type: DataTypes.INTEGER,
            allowNull: false
        },

        selected_option_id: {
            type: DataTypes.INTEGER,
            allowNull: true
        },

        is_correct: {
            type: DataTypes.BOOLEAN,
            allowNull: true
        },

        marks_awarded: {
            type: DataTypes.DECIMAL(8, 2),
            allowNull: false,
            defaultValue: 0
        },

        answered_at: {
            type: DataTypes.DATE,
            allowNull: true
        }
    },
    {
        tableName: "student_answers",
        timestamps: true,
        underscored: true
    }
);

export default StudentAnswer;