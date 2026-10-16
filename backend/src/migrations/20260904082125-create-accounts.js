"use strict";

module.exports = {

    async up(queryInterface, Sequelize){
        await queryInterface.createTable("accounts", {
            id: {
                allowNull: false,
                autoIncrement: true,
                primaryKey: true,
                type: Sequelize.INTEGER
            },

            name: {
                type: Sequelize.STRING(150),
                allowNull: false
            },

            balance: {
                type: Sequelize.DECIMAL(15, 2),
                allowNull: false,
                defaultValue: 0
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
        await queryInterface.dropTable("accounts");

    }

};