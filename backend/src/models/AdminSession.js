import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

/**
 * Sessão administrativa associada a um JWT (campo `jti`).
 *
 * `last_seen_at` é renovado pelo authMiddleware a cada minuto, no máximo,
 * e é o que permite expirar a sessão por inatividade do lado do servidor.
 */
const AdminSession = sequelize.define("AdminSession", {
    id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true
    },

    user_id: {
        type: DataTypes.INTEGER,
        allowNull: false
    },

    token_id: {
        type: DataTypes.STRING(64),
        allowNull: false,
        unique: true
    },

    ip: {
        type: DataTypes.STRING(64),
        allowNull: true
    },

    user_agent: {
        type: DataTypes.STRING(255),
        allowNull: true
    },

    last_seen_at: {
        type: DataTypes.DATE,
        allowNull: false
    },

    expires_at: {
        type: DataTypes.DATE,
        allowNull: false
    },

    revoked_at: {
        type: DataTypes.DATE,
        allowNull: true
    }
}, {
    tableName: "admin_sessions",
    timestamps: true,
    underscored: true,
    indexes: [
        { fields: ["token_id"], unique: true },
        { fields: ["user_id"] },
        { fields: ["expires_at"] }
    ]
});

export default AdminSession;
