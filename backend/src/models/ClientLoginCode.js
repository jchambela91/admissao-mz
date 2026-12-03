import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

/**
 * Código de confirmação enviado por SMS para o login com telemóvel.
 * O código nunca é guardado em claro — apenas o hash HMAC.
 */
const ClientLoginCode = sequelize.define("ClientLoginCode", {
    id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true
    },

    client_id: {
        type: DataTypes.INTEGER,
        allowNull: false
    },

    phone: {
        type: DataTypes.STRING(30),
        allowNull: false
    },

    // Canal por onde o código foi entregue: SMS ou email.
    channel: {
        type: DataTypes.ENUM("sms", "email"),
        allowNull: false,
        defaultValue: "sms"
    },

    code_hash: {
        type: DataTypes.STRING(128),
        allowNull: false
    },

    attempts: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0
    },

    expires_at: {
        type: DataTypes.DATE,
        allowNull: false
    },

    consumed_at: {
        type: DataTypes.DATE,
        allowNull: true
    }
}, {
    tableName: "client_login_codes",
    timestamps: true,
    underscored: true,
    indexes: [
        { fields: ["client_id"] },
        { fields: ["expires_at"] }
    ]
});

export default ClientLoginCode;
