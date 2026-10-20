"use strict";

module.exports = {
    async up(queryInterface, Sequelize) {
        const addColumnIfMissing = async (table, column, definition) => {
            const columns = await queryInterface.describeTable(table);
            if (!columns[column]) await queryInterface.addColumn(table, column, definition);
        };

        await addColumnIfMissing("clients", "subscription_started_at", {
            type: Sequelize.DATE,
            allowNull: true
        });
        await addColumnIfMissing("clients", "subscription_expires_at", {
            type: Sequelize.DATE,
            allowNull: true
        });
        await addColumnIfMissing("exam_attempts", "max_questions", {
            type: Sequelize.INTEGER,
            allowNull: true
        });

        // MySQL cannot safely change the nullability and ON DELETE action of
        // this existing FK in one CHANGE COLUMN operation. Remove/recreate it.
        const [userForeignKeys] = await queryInterface.sequelize.query(
            "SELECT CONSTRAINT_NAME FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'transactions' AND COLUMN_NAME = 'user_id' AND REFERENCED_TABLE_NAME = 'users'"
        );
        for (const foreignKey of userForeignKeys) {
            await queryInterface.removeConstraint("transactions", foreignKey.CONSTRAINT_NAME);
        }
        await queryInterface.changeColumn("transactions", "user_id", {
            type: Sequelize.INTEGER,
            allowNull: true
        });
        await queryInterface.addConstraint("transactions", {
            fields: ["user_id"],
            type: "foreign key",
            name: "fk_transactions_user_id",
            references: { table: "users", field: "id" },
            onUpdate: "CASCADE",
            onDelete: "SET NULL"
        });
        let tables = await queryInterface.showAllTables();
        const hasTable = (name) => tables.some((table) => String(typeof table === "string" ? table : table.tableName).toLowerCase() === name.toLowerCase());
        if (!hasTable("subscription_plans")) await queryInterface.createTable("subscription_plans", {
            id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
            name: { type: Sequelize.STRING(100), allowNull: false, defaultValue: "Subscrição mensal" },
            amount: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
            currency: { type: Sequelize.STRING(3), allowNull: false, defaultValue: "MZN" },
            duration_days: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 30 },
            active: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
            created_at: { type: Sequelize.DATE, allowNull: false },
            updated_at: { type: Sequelize.DATE, allowNull: false }
        });

        tables = await queryInterface.showAllTables();
        if (!hasTable("subscription_payments")) await queryInterface.createTable("subscription_payments", {
            id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
            client_id: {
                type: Sequelize.INTEGER, allowNull: false,
                references: { model: "clients", key: "id" }, onUpdate: "CASCADE", onDelete: "CASCADE"
            },
            plan_id: {
                type: Sequelize.INTEGER, allowNull: false,
                references: { model: "subscription_plans", key: "id" }, onUpdate: "CASCADE", onDelete: "RESTRICT"
            },
            provider: { type: Sequelize.ENUM("mpesa", "emola"), allowNull: false },
            amount: { type: Sequelize.DECIMAL(12, 2), allowNull: false },
            currency: { type: Sequelize.STRING(3), allowNull: false, defaultValue: "MZN" },
            status: {
                type: Sequelize.ENUM("pending", "processing", "paid", "failed", "cancelled"),
                allowNull: false, defaultValue: "pending"
            },
            payer_phone: { type: Sequelize.STRING(30), allowNull: false },
            external_reference: { type: Sequelize.STRING(150), allowNull: false, unique: true },
            provider_reference: { type: Sequelize.STRING(150), allowNull: true, unique: true },
            confirmed_at: { type: Sequelize.DATE, allowNull: true },
            created_at: { type: Sequelize.DATE, allowNull: false },
            updated_at: { type: Sequelize.DATE, allowNull: false }
        });

        await addColumnIfMissing("transactions", "subscription_payment_id", {
            type: Sequelize.INTEGER,
            allowNull: true,
            unique: true,
            references: { model: "subscription_payments", key: "id" },
            onUpdate: "CASCADE",
            onDelete: "SET NULL"
        });
        tables = await queryInterface.showAllTables();
        if (!hasTable("mpesa_transactions")) await queryInterface.createTable("mpesa_transactions", {
            id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
            client_id: {
                type: Sequelize.INTEGER, allowNull: false,
                references: { model: "clients", key: "id" }, onUpdate: "CASCADE", onDelete: "CASCADE"
            },
            subscription_payment_id: {
                type: Sequelize.INTEGER, allowNull: false, unique: true,
                references: { model: "subscription_payments", key: "id" }, onUpdate: "CASCADE", onDelete: "RESTRICT"
            },
            transaction_reference: { type: Sequelize.STRING(150), allowNull: false },
            third_party_reference: { type: Sequelize.STRING(150), allowNull: false },
            amount: { type: Sequelize.DECIMAL(12, 2), allowNull: false },
            payment_month: { type: Sequelize.STRING(7), allowNull: false },
            confirmed_at: { type: Sequelize.DATE, allowNull: false },
            created_at: { type: Sequelize.DATE, allowNull: false },
            updated_at: { type: Sequelize.DATE, allowNull: false }
        });
        await queryInterface.bulkInsert("subscription_plans", [{
            name: "Subscrição mensal",
            amount: 0,
            currency: "MZN",
            duration_days: 30,
            active: true,
            created_at: new Date(),
            updated_at: new Date()
        }]);
    },

    async down(queryInterface, Sequelize) {
        await queryInterface.dropTable("mpesa_transactions");
        await queryInterface.removeColumn("transactions", "subscription_payment_id");
        await queryInterface.dropTable("subscription_payments");
        await queryInterface.dropTable("subscription_plans");
        await queryInterface.changeColumn("transactions", "user_id", {
            type: Sequelize.INTEGER,
            allowNull: false,
            references: { model: "users", key: "id" },
            onUpdate: "CASCADE",
            onDelete: "RESTRICT"
        });
        await queryInterface.removeColumn("exam_attempts", "max_questions");
        await queryInterface.removeColumn("clients", "subscription_expires_at");
        await queryInterface.removeColumn("clients", "subscription_started_at");
    }
};
