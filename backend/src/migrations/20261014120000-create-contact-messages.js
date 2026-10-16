"use strict";

module.exports = {

    async up(queryInterface, Sequelize) {

        await queryInterface.createTable(
            "contact_messages",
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

                email: {
                    type: Sequelize.STRING(150),
                    allowNull: false
                },

                subject: {
                    type: Sequelize.STRING(200),
                    allowNull: true
                },

                message: {
                    type: Sequelize.TEXT,
                    allowNull: false
                },

                status: {
                    type: Sequelize.ENUM("new", "read"),
                    allowNull: false,
                    defaultValue: "new"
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
            "contact_messages"
        );

    }

};
