import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const Faculty = sequelize.define(
    "Faculty",
    {
        id: {
            type: DataTypes.INTEGER,
            autoIncrement: true,
            primaryKey: true
        },

        university_id: {
            type: DataTypes.INTEGER,
            allowNull: false
        },

        name: {
            type: DataTypes.STRING(150),
            allowNull: false
        },

        slug: {
            type: DataTypes.STRING(160),
            allowNull: false,
            unique: true
        },

        description: {
            type: DataTypes.TEXT,
            allowNull: true
        },

        location: {
            type: DataTypes.STRING(120),
            allowNull: true
        },

        status: {
            type: DataTypes.BOOLEAN,
            allowNull: false,
            defaultValue: true
        }
    },
    {
        tableName: "faculties",
        timestamps: true,
        underscored: true
    }
);

export default Faculty;
