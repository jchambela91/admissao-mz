import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

/**
 * Acesso pago a um painel (bolsas, CV ou exames resolvidos).
 *
 * Existe no máximo um registo por aluno/painel. Enquanto o pagamento
 * está pendente, repetir o pedido reutiliza a linha em vez de criar
 * cobranças duplicadas.
 *
 * `expires_at` limita o acesso no tempo (exames resolvidos: 15 dias).
 * NULL significa acesso sem prazo — é o caso dos pagamentos feitos
 * antes de o prazo existir, que mantêm o que compraram.
 */
const PanelAccess = sequelize.define("PanelAccess", {
    id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true
    },

    client_id: {
        type: DataTypes.INTEGER,
        allowNull: false
    },

    panel: {
        type: DataTypes.ENUM("scholarships", "cv", "solved_exams"),
        allowNull: false
    },

    status: {
        type: DataTypes.ENUM("pending", "active"),
        allowNull: false,
        defaultValue: "pending"
    },

    amount: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        defaultValue: 0
    },

    currency: {
        type: DataTypes.STRING(3),
        allowNull: false,
        defaultValue: "MZN"
    },

    provider: {
        type: DataTypes.ENUM("mpesa", "emola"),
        allowNull: false,
        defaultValue: "mpesa"
    },

    payer_phone: {
        type: DataTypes.STRING(30),
        allowNull: false
    },

    reference: {
        type: DataTypes.STRING(150),
        allowNull: false,
        unique: true
    },

    // Código do comprovativo enviado pelo aluno no pagamento
    // manual (e-Mola por código de comerciante).
    proof_reference: {
        type: DataTypes.STRING(150),
        allowNull: true
    },

    // true quando a confirmação é simulada (sem gateway M-Pesa real).
    simulated: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true
    },

    requested_at: {
        type: DataTypes.DATE,
        allowNull: false
    },

    activated_at: {
        type: DataTypes.DATE,
        allowNull: true
    },

    // Fim do acesso. NULL = sem prazo (compras antigas).
    expires_at: {
        type: DataTypes.DATE,
        allowNull: true
    }
}, {
    tableName: "panel_accesses",
    timestamps: true,
    underscored: true,
    indexes: [
        {
            unique: true,
            fields: ["client_id", "panel"]
        }
    ]
});

export default PanelAccess;
