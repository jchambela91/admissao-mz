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
        },

        // Texto de apoio das questões de compreensão de texto.
        // Fica na ligação com o exame (e não na questão) porque é
        // o exame que traz o texto; o runner mostra-o ao aluno
        // enquanto responde, sem ele ter de o procurar na
        // digitalização do enunciado.
        passage: {
            type: DataTypes.TEXT,
            allowNull: true
        }
    },
    {
        tableName: "exam_questions",
        timestamps: true,
        underscored: true
    }
);

export default ExamQuestion;