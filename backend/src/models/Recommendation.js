import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const Recommendation = sequelize.define(
    "Recommendation",
    {
        id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true
        },

        client_id: {
            type: DataTypes.INTEGER,
            allowNull: false
        },

        recommended_client_id: {
            type: DataTypes.INTEGER,
            allowNull: true
        },

        name: {
            type: DataTypes.STRING(150),
            allowNull: false
        },

        email: {
            type: DataTypes.STRING(150),
            allowNull: false,
            validate: {
                isEmail: true
            }
        },

        token: {
            type: DataTypes.STRING(64),
            allowNull: false,
            unique: true
        },

        accepted_at: {
            type: DataTypes.DATE,
            allowNull: true
        }
    },
    {
        tableName: "recommendations",
        timestamps: true
    }
);

export default Recommendation;
