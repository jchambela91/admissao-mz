import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";


const Account = sequelize.define(
    "Account",
    {

        id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true
        },

        name: {
            type: DataTypes.STRING(150),
            allowNull: false
        },

        balance: {
            type: DataTypes.DECIMAL(15, 2),
            allowNull: false,
            defaultValue: 0
        }

    },
    {
        tableName: "accounts",
        timestamps: true
    }
);


export default Account;