import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const SubscriptionPayment = sequelize.define("SubscriptionPayment", {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    client_id: { type: DataTypes.INTEGER, allowNull: false },
    plan_id: { type: DataTypes.INTEGER, allowNull: false },
    provider: { type: DataTypes.ENUM("mpesa", "emola"), allowNull: false },
    amount: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
    currency: { type: DataTypes.STRING(3), allowNull: false, defaultValue: "MZN" },
    status: {
        type: DataTypes.ENUM("pending", "processing", "paid", "failed", "cancelled"),
        allowNull: false,
        defaultValue: "pending"
    },
    payer_phone: { type: DataTypes.STRING(30), allowNull: false },
    external_reference: { type: DataTypes.STRING(150), allowNull: false, unique: true },
    provider_reference: { type: DataTypes.STRING(150), allowNull: true, unique: true },
    // Código do comprovativo indicado pelo aluno (ID da transacção
    // M-Pesa/e-Mola). O admin confere antes de validar.
    proof_reference: { type: DataTypes.STRING(150), allowNull: true },
    // Registo da validação manual feita em /subscriptions.
    reviewed_by: { type: DataTypes.INTEGER, allowNull: true },
    reviewed_at: { type: DataTypes.DATE, allowNull: true },
    confirmed_at: { type: DataTypes.DATE, allowNull: true }
}, { tableName: "subscription_payments", timestamps: true, underscored: true });

export default SubscriptionPayment;
