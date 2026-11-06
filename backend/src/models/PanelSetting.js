import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const PanelSetting = sequelize.define("PanelSetting", {
    id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true
    },

    panel: {
        type: DataTypes.ENUM("scholarships", "cv", "solved_exams"),
        allowNull: false,
        unique: true
    },

    title: {
        type: DataTypes.STRING(120),
        allowNull: false
    },

    amount: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        defaultValue: 0
    },

    // Preço especial para quem já tem a subscrição mensal ativa.
    subscriber_amount: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        defaultValue: 0
    },

    currency: {
        type: DataTypes.STRING(3),
        allowNull: false,
        defaultValue: "MZN"
    },

    active: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true
    }
}, {
    tableName: "panel_settings",
    timestamps: true,
    underscored: true
});

export default PanelSetting;
