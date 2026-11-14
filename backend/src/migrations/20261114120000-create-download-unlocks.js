"use strict";

// =====================================================
// DESBLOQUEIO DE DOWNLOADS POR GRUPO
//
// A subscrição abre o painel; cada grupo (disciplina +
// universidade) de exames resolvidos custa 185 MT e cada
// pacote de miscelâneas 35 MT. O pedido fica pendente até
// o admin validar e o acesso termina com a subscrição do
// aluno (expires_at).
// =====================================================

const TABLE = "download_unlocks";

module.exports = {
    async up(queryInterface, Sequelize) {
        const tables = await queryInterface.showAllTables();

        // A tabela pode já ter sido criada à mão numa base local.
        if (tables.map(String).includes(TABLE)) {
            return;
        }

        await queryInterface.createTable(TABLE, {
            id: {
                type: Sequelize.INTEGER,
                autoIncrement: true,
                primaryKey: true
            },

            client_id: {
                type: Sequelize.INTEGER,
                allowNull: false
            },

            scope: {
                type: Sequelize.ENUM("solved_exams", "frequent_questions"),
                allowNull: false,
                defaultValue: "solved_exams"
            },

            group_key: {
                type: Sequelize.STRING(160),
                allowNull: false
            },

            group_label: {
                type: Sequelize.STRING(180),
                allowNull: false
            },

            exam_ids: {
                type: Sequelize.TEXT,
                allowNull: true
            },

            amount: {
                type: Sequelize.DECIMAL(10, 2),
                allowNull: false
            },

            currency: {
                type: Sequelize.STRING(8),
                allowNull: false,
                defaultValue: "MZN"
            },

            provider: {
                type: Sequelize.ENUM("mpesa", "emola"),
                allowNull: false,
                defaultValue: "mpesa"
            },

            payer_phone: {
                type: Sequelize.STRING(20),
                allowNull: true
            },

            reference: {
                type: Sequelize.STRING(40),
                allowNull: false
            },

            status: {
                type: Sequelize.ENUM("pending", "approved", "rejected"),
                allowNull: false,
                defaultValue: "pending"
            },

            requested_at: {
                type: Sequelize.DATE,
                allowNull: false
            },

            approved_at: {
                type: Sequelize.DATE,
                allowNull: true
            },

            approved_by: {
                type: Sequelize.INTEGER,
                allowNull: true
            },

            expires_at: {
                type: Sequelize.DATE,
                allowNull: true
            },

            created_at: {
                type: Sequelize.DATE,
                allowNull: false
            },

            updated_at: {
                type: Sequelize.DATE,
                allowNull: false
            }
        });

        await queryInterface.addIndex(TABLE, ["client_id", "scope", "group_key", "status"], {
            name: "idx_unlock_client"
        });
    },

    async down(queryInterface) {
        const tables = await queryInterface.showAllTables();

        if (tables.map(String).includes(TABLE)) {
            await queryInterface.dropTable(TABLE);
        }
    }
};
