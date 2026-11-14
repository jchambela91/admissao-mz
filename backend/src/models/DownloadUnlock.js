import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

/*
 * Pedido de desbloqueio de um grupo de downloads.
 *
 * O aluno já tem a subscrição do painel (350 MT/30 dias ou 170 MT/15
 * dias) e, dentro de "Exames Resolvidos", paga 185 MT por cada grupo
 * (disciplina + universidade) que quer descarregar. As miscelâneas de
 * "Perguntas frequentes" seguem o mesmo circuito a 35 MT.
 *
 * O download só abre depois de o admin validar o pedido, e o acesso
 * dura até ao fim da subscrição do aluno.
 */
const DownloadUnlock = sequelize.define(
    "DownloadUnlock",
    {
        id: {
            type: DataTypes.INTEGER,
            autoIncrement: true,
            primaryKey: true
        },

        client_id: {
            type: DataTypes.INTEGER,
            allowNull: false
        },

        // solved_exams | frequent_questions
        scope: {
            type: DataTypes.ENUM("solved_exams", "frequent_questions"),
            allowNull: false,
            defaultValue: "solved_exams"
        },

        // Identificador do cartão: universidade + disciplina.
        group_key: {
            type: DataTypes.STRING(160),
            allowNull: false
        },

        group_label: {
            type: DataTypes.STRING(180),
            allowNull: false
        },

        // Exames incluídos, para o pacote ficar registado como foi pedido.
        exam_ids: {
            type: DataTypes.TEXT,
            allowNull: true
        },

        amount: {
            type: DataTypes.DECIMAL(10, 2),
            allowNull: false
        },

        currency: {
            type: DataTypes.STRING(8),
            allowNull: false,
            defaultValue: "MZN"
        },

        provider: {
            type: DataTypes.ENUM("mpesa", "emola"),
            allowNull: false,
            defaultValue: "mpesa"
        },

        payer_phone: {
            type: DataTypes.STRING(20),
            allowNull: true
        },

        reference: {
            type: DataTypes.STRING(40),
            allowNull: false
        },

        status: {
            type: DataTypes.ENUM("pending", "approved", "rejected"),
            allowNull: false,
            defaultValue: "pending"
        },

        requested_at: {
            type: DataTypes.DATE,
            allowNull: false,
            defaultValue: DataTypes.NOW
        },

        approved_at: {
            type: DataTypes.DATE,
            allowNull: true
        },

        approved_by: {
            type: DataTypes.INTEGER,
            allowNull: true
        },

        // Fim da subscrição no momento da validação.
        expires_at: {
            type: DataTypes.DATE,
            allowNull: true
        }
    },
    {
        tableName: "download_unlocks",
        timestamps: true,
        underscored: true
    }
);

export default DownloadUnlock;
