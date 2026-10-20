import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const QuestionOption = sequelize.define(
    "QuestionOption",
    {
        id: {
            type: DataTypes.INTEGER,
            autoIncrement: true,
            primaryKey: true
        },

        question_id: {
            type: DataTypes.INTEGER,
            allowNull: false
        },

        option_letter: {
            type: DataTypes.STRING(5),
            allowNull: false
        },

        option_text: {
            type: DataTypes.TEXT,
            allowNull: false
        },

        image: {
            type: DataTypes.STRING(255),
            allowNull: true
        },

        is_correct: {
            type: DataTypes.BOOLEAN,
            allowNull: false,
            defaultValue: false
        }
    },
    {
        tableName: "question_options",
        timestamps: true,
        underscored: true
    }
);

export default QuestionOption;