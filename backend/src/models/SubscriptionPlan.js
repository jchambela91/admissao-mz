import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const SubscriptionPlan = sequelize.define("SubscriptionPlan", {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    name: { type: DataTypes.STRING(100), allowNull: false, defaultValue: "Subscrição mensal" },
    amount: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    currency: { type: DataTypes.STRING(3), allowNull: false, defaultValue: "MZN" },
    duration_days: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 30 },
    active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true }
}, { tableName: "subscription_plans", timestamps: true, underscored: true });

export default SubscriptionPlan;
