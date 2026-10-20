import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const MpesaTransaction = sequelize.define("MpesaTransaction", {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    client_id: { type: DataTypes.INTEGER, allowNull: false },
    subscription_payment_id: { type: DataTypes.INTEGER, allowNull: false, unique: true },
    transaction_reference: { type: DataTypes.STRING(150), allowNull: false },
    third_party_reference: { type: DataTypes.STRING(150), allowNull: false },
    amount: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
    payment_month: { type: DataTypes.STRING(7), allowNull: false },
    confirmed_at: { type: DataTypes.DATE, allowNull: false }
}, { tableName: "mpesa_transactions", timestamps: true, underscored: true });

export default MpesaTransaction;
