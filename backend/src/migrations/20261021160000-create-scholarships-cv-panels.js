"use strict";

/**
 * Painéis de Bolsas de Estudo e Criação de CV.
 *
 * - panel_settings: preço/estado de cada painel (editável no admin);
 * - panel_accesses: pagamento M-Pesa e acesso do aluno ao painel;
 * - scholarships / scholarship_applications: divulgação e candidaturas;
 * - cv_profiles: currículo guardado por aluno.
 */
module.exports = {
    async up(queryInterface, Sequelize) {
        let tables = await queryInterface.showAllTables();
        const hasTable = (name) => tables.some((table) => {
            const current = String(typeof table === "string" ? table : table.tableName);
            return current.toLowerCase() === name.toLowerCase();
        });

        if (!hasTable("panel_settings")) {
            await queryInterface.createTable("panel_settings", {
                id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
                panel: { type: Sequelize.ENUM("scholarships", "cv"), allowNull: false, unique: true },
                title: { type: Sequelize.STRING(120), allowNull: false },
                amount: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
                currency: { type: Sequelize.STRING(3), allowNull: false, defaultValue: "MZN" },
                active: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
                created_at: { type: Sequelize.DATE, allowNull: false },
                updated_at: { type: Sequelize.DATE, allowNull: false }
            });
        }

        tables = await queryInterface.showAllTables();

        if (!hasTable("panel_accesses")) {
            await queryInterface.createTable("panel_accesses", {
                id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
                client_id: {
                    type: Sequelize.INTEGER,
                    allowNull: false,
                    references: { model: "clients", key: "id" },
                    onUpdate: "CASCADE",
                    onDelete: "CASCADE"
                },
                panel: { type: Sequelize.ENUM("scholarships", "cv"), allowNull: false },
                status: { type: Sequelize.ENUM("pending", "active"), allowNull: false, defaultValue: "pending" },
                amount: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
                currency: { type: Sequelize.STRING(3), allowNull: false, defaultValue: "MZN" },
                provider: { type: Sequelize.ENUM("mpesa"), allowNull: false, defaultValue: "mpesa" },
                payer_phone: { type: Sequelize.STRING(30), allowNull: false },
                reference: { type: Sequelize.STRING(150), allowNull: false, unique: true },
                simulated: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
                requested_at: { type: Sequelize.DATE, allowNull: false },
                activated_at: { type: Sequelize.DATE, allowNull: true },
                created_at: { type: Sequelize.DATE, allowNull: false },
                updated_at: { type: Sequelize.DATE, allowNull: false }
            });
            await queryInterface.addIndex("panel_accesses", ["client_id", "panel"], {
                unique: true,
                name: "panel_accesses_client_panel_unique"
            });
        }

        tables = await queryInterface.showAllTables();

        if (!hasTable("scholarships")) {
            await queryInterface.createTable("scholarships", {
                id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
                title: { type: Sequelize.STRING(180), allowNull: false },
                provider: { type: Sequelize.STRING(150), allowNull: false },
                description: { type: Sequelize.TEXT, allowNull: false },
                eligibility: { type: Sequelize.TEXT, allowNull: true },
                benefits: { type: Sequelize.TEXT, allowNull: true },
                funding: { type: Sequelize.STRING(150), allowNull: true },
                location: { type: Sequelize.STRING(120), allowNull: true },
                level: { type: Sequelize.STRING(80), allowNull: true },
                deadline: { type: Sequelize.DATEONLY, allowNull: true },
                apply_url: { type: Sequelize.STRING(500), allowNull: true },
                status: { type: Sequelize.ENUM("draft", "published", "closed"), allowNull: false, defaultValue: "draft" },
                featured: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
                created_at: { type: Sequelize.DATE, allowNull: false },
                updated_at: { type: Sequelize.DATE, allowNull: false }
            });
        }

        tables = await queryInterface.showAllTables();

        if (!hasTable("scholarship_applications")) {
            await queryInterface.createTable("scholarship_applications", {
                id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
                scholarship_id: {
                    type: Sequelize.INTEGER,
                    allowNull: false,
                    references: { model: "scholarships", key: "id" },
                    onUpdate: "CASCADE",
                    onDelete: "CASCADE"
                },
                client_id: {
                    type: Sequelize.INTEGER,
                    allowNull: false,
                    references: { model: "clients", key: "id" },
                    onUpdate: "CASCADE",
                    onDelete: "CASCADE"
                },
                motivation: { type: Sequelize.TEXT, allowNull: false },
                average: { type: Sequelize.DECIMAL(5, 2), allowNull: true },
                status: {
                    type: Sequelize.ENUM("submitted", "under_review", "approved", "rejected"),
                    allowNull: false,
                    defaultValue: "submitted"
                },
                created_at: { type: Sequelize.DATE, allowNull: false },
                updated_at: { type: Sequelize.DATE, allowNull: false }
            });
            await queryInterface.addIndex("scholarship_applications", ["scholarship_id", "client_id"], {
                unique: true,
                name: "scholarship_applications_unique"
            });
        }

        tables = await queryInterface.showAllTables();

        if (!hasTable("cv_profiles")) {
            await queryInterface.createTable("cv_profiles", {
                id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
                client_id: {
                    type: Sequelize.INTEGER,
                    allowNull: false,
                    unique: true,
                    references: { model: "clients", key: "id" },
                    onUpdate: "CASCADE",
                    onDelete: "CASCADE"
                },
                template: { type: Sequelize.STRING(40), allowNull: false, defaultValue: "moderno" },
                data: { type: Sequelize.JSON, allowNull: false },
                created_at: { type: Sequelize.DATE, allowNull: false },
                updated_at: { type: Sequelize.DATE, allowNull: false }
            });
        }

        const [settings] = await queryInterface.sequelize.query(
            "SELECT COUNT(*) AS total FROM panel_settings"
        );

        if (Number(settings?.[0]?.total || 0) === 0) {
            await queryInterface.bulkInsert("panel_settings", [
                {
                    panel: "scholarships",
                    title: "Bolsas de Estudo",
                    amount: 250,
                    currency: "MZN",
                    active: true,
                    created_at: new Date(),
                    updated_at: new Date()
                },
                {
                    panel: "cv",
                    title: "Criação de CV",
                    amount: 200,
                    currency: "MZN",
                    active: true,
                    created_at: new Date(),
                    updated_at: new Date()
                }
            ]);
        }
    },

    async down(queryInterface) {
        await queryInterface.dropTable("cv_profiles");
        await queryInterface.dropTable("scholarship_applications");
        await queryInterface.dropTable("scholarships");
        await queryInterface.dropTable("panel_accesses");
        await queryInterface.dropTable("panel_settings");
    }
};
