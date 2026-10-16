import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const Edital = sequelize.define(
    "Edital",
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

        title: {
            type: DataTypes.STRING(255),
            allowNull: false
        },

        file_name: {
            type: DataTypes.STRING(255),
            allowNull: false
        },

        original_name: {
            type: DataTypes.STRING(255),
            allowNull: false
        },

        file_path: {
            type: DataTypes.STRING(500),
            allowNull: false
        },

        file_type: {
            type: DataTypes.STRING(100),
            allowNull: false
        },

        file_size: {
            type: DataTypes.BIGINT,
            allowNull: true
        }
    },
    {
        tableName: "editais",
        timestamps: true,
        underscored: true
    }
);

export default Edital;
