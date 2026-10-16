"use strict";

module.exports = {

    async up(queryInterface, Sequelize) {
        await queryInterface.createTable(
            "clients",            {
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

                address: {
                    type: Sequelize.STRING(255),
                    allowNull: false
                },

                phone: {
                    type: Sequelize.STRING(30),
                    allowNull: false
                },

                email: {
                    type: Sequelize.STRING(150),
                    allowNull: true
                },

                profession: {
                    type: Sequelize.STRING(150),
                    allowNull: true
                },

                createdAt: {
                    allowNull: false,
                    type: Sequelize.DATE
                },

                updatedAt: {
                    allowNull: false,
                    type: Sequelize.DATE
                }
            }
        );

    },


    async down(queryInterface){
        await queryInterface.dropTable("clients");
    }

};