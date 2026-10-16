import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const Subject = sequelize.define(
    "Subject",
    {
        id: {
            type: DataTypes.INTEGER,
            autoIncrement: true,
            primaryKey: true
        },

        name: {
            type: DataTypes.STRING(120),
            allowNull: false,
            unique: true
        },

        slug: {
            type: DataTypes.STRING(150),
            allowNull: false,
            unique: true
        },

        description: {
            type: DataTypes.TEXT,
            allowNull: true
        },

        status: {
            type: DataTypes.BOOLEAN,
            allowNull: false,
            defaultValue: true
        }
    },
    {
        tableName: "subjects",
        timestamps: true,
        underscored: true
    }
);

export default Subject;