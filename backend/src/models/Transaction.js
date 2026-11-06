import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";


const Transaction = sequelize.define(
    "Transaction",
    {

        id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true
        },

        description: {
            type: DataTypes.STRING(150),
            allowNull: false
        },

        incomes: {
            type: DataTypes.DECIMAL(15, 2),
            allowNull: false,
            defaultValue: 0
        },

        expenses: {
            type: DataTypes.DECIMAL(15, 2),
            allowNull: false,
            defaultValue: 0
        },

        balance: {
            type: DataTypes.DECIMAL(15, 2),
            allowNull: true
        },

        account_id: {
            type: DataTypes.INTEGER,
            allowNull: false
        },

        client_id: {
            type: DataTypes.INTEGER,
            allowNull: true
        },

        user_id: {
            type: DataTypes.INTEGER,
            allowNull: true
        },

        subscription_payment_id: {
            type: DataTypes.INTEGER,
            allowNull: true,
            unique: true
        },
     status: {
    type: DataTypes.ENUM("active", "cancelled"),
    allowNull: false,
    defaultValue: "active"
},

cancelled_at: {
    type: DataTypes.DATE,
    allowNull: true
}

    },
    {
        tableName: "transactions",
        timestamps: true
    }
);


export default Transaction;
