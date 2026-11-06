"use strict";

/**
 * Sessões administrativas revogáveis.
 *
 * O JWT do admin deixa de ser suficiente por si só: cada token passa a ter
 * um registo nesta tabela (identificado pelo `jti`). Assim é possível:
 *   - encerrar a sessão no servidor no logout;
 *   - expirar a sessão por inatividade (last_seen_at);
 *   - impor um limite absoluto (expires_at).
 */
module.exports = {
    async up(queryInterface, Sequelize) {
        const tables = await queryInterface.showAllTables();
        const hasTable = (name) => tables.some((table) => {
            const current = String(typeof table === "string" ? table : table.tableName);
            return current.toLowerCase() === name.toLowerCase();
        });

        if (hasTable("admin_sessions")) {
            return;
        }

        await queryInterface.createTable("admin_sessions", {
            id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
            user_id: {
                type: Sequelize.INTEGER,
                allowNull: false,
                references: { model: "users", key: "id" },
                onUpdate: "CASCADE",
                onDelete: "CASCADE"
            },
            token_id: { type: Sequelize.STRING(64), allowNull: false },
            ip: { type: Sequelize.STRING(64), allowNull: true },
            user_agent: { type: Sequelize.STRING(255), allowNull: true },
            last_seen_at: { type: Sequelize.DATE, allowNull: false },
            expires_at: { type: Sequelize.DATE, allowNull: false },
            revoked_at: { type: Sequelize.DATE, allowNull: true },
            created_at: { type: Sequelize.DATE, allowNull: false },
            updated_at: { type: Sequelize.DATE, allowNull: false }
        });

        await queryInterface.addIndex("admin_sessions", ["token_id"], {
            name: "admin_sessions_token_id",
            unique: true
        });
        await queryInterface.addIndex("admin_sessions", ["user_id"], {
            name: "admin_sessions_user_id"
        });
        await queryInterface.addIndex("admin_sessions", ["expires_at"], {
            name: "admin_sessions_expires_at"
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable("admin_sessions");
    }
};
