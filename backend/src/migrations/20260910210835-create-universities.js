"use strict";

module.exports = {
    async up(queryInterface, Sequelize) {

        await queryInterface.createTable(
            "universities",
            {
                id: {
                    type: Sequelize.INTEGER,
                    autoIncrement: true,
                    primaryKey: true,
                    allowNull: false
                },

                name: {
                    type: Sequelize.STRING(150),
                    allowNull: false
                },

                short_name: {
                    type: Sequelize.STRING(30),
                    allowNull: true
                },

                slug: {
                    type: Sequelize.STRING(160),
                    allowNull: false,
                    unique: true
                },

                description: {
                    type: Sequelize.TEXT,
                    allowNull: true
                },

                logo: {
                    type: Sequelize.STRING(255),
                    allowNull: true
                },

                website: {
                    type: Sequelize.STRING(255),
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
        await queryInterface.dropTable("universities");
    }
};