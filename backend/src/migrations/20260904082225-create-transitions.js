"use strict";

module.exports = {

    async up(queryInterface, Sequelize){
        await queryInterface.createTable("transitions", {

            id: {
                allowNull: false,
                autoIncrement: true,
                primaryKey: true,
                type: Sequelize.INTEGER
            },

            description: {
                type: Sequelize.STRING(150),
                allowNull: false
            },

            incomes: {
                type: Sequelize.DECIMAL(15, 2),
                allowNull: false,
                defaultValue: 0
            },

            expenses: {
                type: Sequelize.DECIMAL(15, 2),
                allowNull: false,
                defaultValue: 0
            },

            balance: {
                type: Sequelize.DECIMAL(15, 2),
                allowNull: true
            },

              account_id: {
                type: Sequelize.INTEGER,
                allowNull: false,

                references: {
                    model: "accounts",
                    key: "id"
                },
                onUpdate: "CASCADE",
                onDelete: "RESTRICT"
            },

            client_id: {
                type: Sequelize.INTEGER,
                allowNull: true,

                references: {
                    model: "clients",
                    key: "id"
                },
                onUpdate: "CASCADE",
                onDelete: "SET NULL"
            },

            user_id: {
                type: Sequelize.INTEGER,
                allowNull: false,

                references: {
                    model: "users",
                    key: "id"
                },

                onUpdate: "CASCADE",
                onDelete: "RESTRICT"
            },


            createdAt: {
                allowNull: false,
                type: Sequelize.DATE
            },

            updatedAt: {
                allowNull: false,
                type: Sequelize.DATE
            }

        });

    },


    async down(queryInterface) {

        await queryInterface.dropTable(
            "transitions"
        );

    }

};