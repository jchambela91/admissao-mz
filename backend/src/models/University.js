import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const University = sequelize.define(
    "University",
    {
        id: {
            type: DataTypes.INTEGER,
            autoIncrement: true,
            primaryKey: true
        },

        name: {
            type: DataTypes.STRING(150),
            allowNull: false
        },

        short_name: {
            type: DataTypes.STRING(30),
            allowNull: true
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

        logo: {
            type: DataTypes.STRING(255),
            allowNull: true
        },

        website: {
            type: DataTypes.STRING(255),
            allowNull: true
        },

        status: {
            type: DataTypes.BOOLEAN,
            allowNull: false,
            defaultValue: true
        }
    },
    {
        tableName: "universities",
        timestamps: true,
        underscored: true
    }
);

export default University;