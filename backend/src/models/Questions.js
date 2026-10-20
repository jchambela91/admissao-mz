import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const Question = sequelize.define(
    "Question",
    {
        id: {
            type: DataTypes.INTEGER,
            autoIncrement: true,
            primaryKey: true
        },

        topic_id: {
            type: DataTypes.INTEGER,
            allowNull: false
        },

        statement: {
            type: DataTypes.TEXT,
            allowNull: false
        },

        type: {
            type: DataTypes.ENUM(
                "multiple_choice",
                "true_false"
            ),
            allowNull: false,
            defaultValue: "multiple_choice"
        },

        difficulty: {
            type: DataTypes.ENUM(
                "easy",
                "medium",
                "hard"
            ),
            allowNull: false,
            defaultValue: "medium"
        },

        explanation: {
            type: DataTypes.TEXT,
            allowNull: true
        },

        image: {
            type: DataTypes.STRING(255),
            allowNull: true
        },

        marks: {
            type: DataTypes.DECIMAL(5, 2),
            allowNull: false,
            defaultValue: 1
        },

        status: {
            type: DataTypes.BOOLEAN,
            allowNull: false,
            defaultValue: true
        }
    },
    {
        tableName: "questions",
        timestamps: true,
        underscored: true
    }
);

export default Question;