"use strict";

module.exports = {

    async up(queryInterface, Sequelize) {

        await queryInterface.createTable(
            "subjects",
            {
                id: {
                    type: Sequelize.INTEGER,
                    allowNull: false,
                    autoIncrement: true,
                    primaryKey: true
                },

                name: {
                    type: Sequelize.STRING(120),
                    allowNull: false,
                    unique: true
                },

                slug: {
                    type: Sequelize.STRING(150),
                    allowNull: false,
                    unique: true
                },

                description: {
                    type: Sequelize.TEXT,
                    allowNull: true
                },

                status: {
                    type: Sequelize.BOOLEAN,
                    allowNull: false,
                    defaultValue: true
                },

                created_at: {
                    type: Sequelize.DATE,
                    allowNull: false
                },

                updated_at: {
                    type: Sequelize.DATE,
                    allowNull: false
                }
            }
        );

    },


    async down(queryInterface) {

        await queryInterface.dropTable(
            "subjects"
        );

    }

};