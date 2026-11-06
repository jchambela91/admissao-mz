"use strict";

const TABLES = ["subscription_plans", "subscription_payments", "mpesa_transactions"];

module.exports = {
    async up(queryInterface) {
        for (const table of TABLES) {
            const tables = await queryInterface.showAllTables();
            const exists = tables.some((item) =>
                String(typeof item === "string" ? item : item.tableName).toLowerCase() === table
            );
            if (!exists) continue;

            let columns = await queryInterface.describeTable(table);
            if (columns.createdAt && !columns.created_at) {
                await queryInterface.renameColumn(table, "createdAt", "created_at");
            }
            columns = await queryInterface.describeTable(table);
            if (columns.updatedAt && !columns.updated_at) {
                await queryInterface.renameColumn(table, "updatedAt", "updated_at");
            }
        }
    },

    async down(queryInterface) {
        for (const table of TABLES) {
            const tables = await queryInterface.showAllTables();
            const exists = tables.some((item) =>
                String(typeof item === "string" ? item : item.tableName).toLowerCase() === table
            );
            if (!exists) continue;

            let columns = await queryInterface.describeTable(table);
            if (columns.created_at && !columns.createdAt) {
                await queryInterface.renameColumn(table, "created_at", "createdAt");
            }
            columns = await queryInterface.describeTable(table);
            if (columns.updated_at && !columns.updatedAt) {
                await queryInterface.renameColumn(table, "updated_at", "updatedAt");
            }
        }
    }
};
