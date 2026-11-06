"use strict";

/**
 * Códigos de confirmação para login com número de telemóvel.
 */
module.exports = {
    async up(queryInterface, Sequelize) {
        const tables = await queryInterface.showAllTables();
        const hasTable = (name) => tables.some((table) => {
            const current = String(typeof table === "string" ? table : table.tableName);
            return current.toLowerCase() === name.toLowerCase();
        });

        if (hasTable("client_login_codes")) {
            return;
        }

        await queryInterface.createTable("client_login_codes", {
            id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
            client_id: {
                type: Sequelize.INTEGER,
                allowNull: false,
                references: { model: "clients", key: "id" },
                onUpdate: "CASCADE",
                onDelete: "CASCADE"
            },
            phone: { type: Sequelize.STRING(30), allowNull: false },
            code_hash: { type: Sequelize.STRING(128), allowNull: false },
            attempts: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
            expires_at: { type: Sequelize.DATE, allowNull: false },
            consumed_at: { type: Sequelize.DATE, allowNull: true },
            created_at: { type: Sequelize.DATE, allowNull: false },
            updated_at: { type: Sequelize.DATE, allowNull: false }
        });

        await queryInterface.addIndex("client_login_codes", ["client_id"], {
            name: "client_login_codes_client_id"
        });
        await queryInterface.addIndex("client_login_codes", ["expires_at"], {
            name: "client_login_codes_expires_at"
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable("client_login_codes");
    }
};
