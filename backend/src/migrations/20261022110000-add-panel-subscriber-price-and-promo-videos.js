"use strict";

module.exports = {
    async up(queryInterface, Sequelize) {
        const tables = await queryInterface.showAllTables();
        const hasTable = (name) => tables.some((table) => {
            const current = String(typeof table === "string" ? table : table.tableName);
            return current.toLowerCase() === name.toLowerCase();
        });

        const panelColumns = await queryInterface.describeTable("panel_settings");

        if (!panelColumns.subscriber_amount) {
            await queryInterface.addColumn("panel_settings", "subscriber_amount", {
                type: Sequelize.DECIMAL(12, 2),
                allowNull: false,
                defaultValue: 0
            });
        }

        // Quem já paga a subscrição mensal paga apenas 50 MT pela bolsa.
        await queryInterface.sequelize.query(
            "UPDATE panel_settings SET subscriber_amount = 50 WHERE panel = 'scholarships'"
        );

        if (!hasTable("promo_videos")) {
            await queryInterface.createTable("promo_videos", {
                id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
                title: { type: Sequelize.STRING(150), allowNull: false },
                description: { type: Sequelize.TEXT, allowNull: true },
                video_url: { type: Sequelize.STRING(500), allowNull: false },
                thumbnail_url: { type: Sequelize.STRING(500), allowNull: true },
                duration_seconds: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 60 },
                status: {
                    type: Sequelize.ENUM("draft", "published"),
                    allowNull: false,
                    defaultValue: "draft"
                },
                sort_order: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
                created_at: { type: Sequelize.DATE, allowNull: false },
                updated_at: { type: Sequelize.DATE, allowNull: false }
            });
        }
    },

    async down(queryInterface) {
        await queryInterface.dropTable("promo_videos");
        await queryInterface.removeColumn("panel_settings", "subscriber_amount");
    }
};
