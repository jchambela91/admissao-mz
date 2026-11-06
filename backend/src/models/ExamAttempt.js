import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";


const ExamAttempt = sequelize.define(
    "ExamAttempt",
    {
        id: {
            type: DataTypes.INTEGER,
            autoIncrement: true,
            primaryKey: true
        },


        // =================================================
        // ADMIN / USER
        // =================================================

        user_id: {
            type: DataTypes.INTEGER,
            allowNull: true
        },


        // =================================================
        // CLIENT / STUDENT
        // =================================================

        client_id: {
            type: DataTypes.INTEGER,
            allowNull: true
        },


        exam_id: {
            type: DataTypes.INTEGER,
            allowNull: false
        },


        started_at: {
            type: DataTypes.DATE,
            allowNull: false
        },


        expires_at: {
            type: DataTypes.DATE,
            allowNull: true
        },


        submitted_at: {
            type: DataTypes.DATE,
            allowNull: true
        },


        status: {
            type: DataTypes.ENUM(
                "in_progress",
                "submitted",
                "expired",
                "cancelled"
            ),
            allowNull: false,
            defaultValue: "in_progress"
        },


        total_questions: {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 0
        },


        answered_questions: {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 0
        },

        max_questions: {
            type: DataTypes.INTEGER,
            allowNull: true
        },


        correct_answers: {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 0
        },


        wrong_answers: {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 0
        },


        unanswered_questions: {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 0
        },


        score: {
            type: DataTypes.DECIMAL(8, 2),
            allowNull: false,
            defaultValue: 0
        },


        total_marks: {
            type: DataTypes.DECIMAL(8, 2),
            allowNull: false,
            defaultValue: 0
        },


        percentage: {
            type: DataTypes.DECIMAL(5, 2),
            allowNull: false,
            defaultValue: 0
        }
    },
    {
        tableName: "exam_attempts",
        timestamps: true,
        underscored: true
    }
);


export default ExamAttempt;

