import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const ExtractedQuestionOption = sequelize.define(
    "ExtractedQuestionOption",
    {
        id: {
            type: DataTypes.INTEGER,
            autoIncrement: true,
            primaryKey: true
        },

        extracted_question_id: {
            type: DataTypes.INTEGER,
            allowNull: false
        },

        option_letter: {
            type: DataTypes.STRING(5),
            allowNull: false
        },

        option_text: {
            type: DataTypes.TEXT,
            allowNull: true
        },

        image: {
            type: DataTypes.STRING(500),
            allowNull: true
        },

        is_correct: {
            type: DataTypes.BOOLEAN,
            allowNull: true
        }
    },
    {
        tableName: "extracted_question_options",
        timestamps: true,
        underscored: true
    }
);

export default ExtractedQuestionOption;