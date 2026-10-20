"use strict";

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable(
            "users",
            {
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

                email: {
                    type: Sequelize.STRING(150),
                    allowNull: false,
                    unique: true
                },

                password: {
                    type: Sequelize.STRING(255),
                    allowNull: false
                },

                level: {
                    type: Sequelize.ENUM(
                        "admin",
                        "manager",
                        "user"
                    ),
                    allowNull: false,
                    defaultValue: "user"
                },

                photo: {
                    type: Sequelize.STRING(255),
                    allowNull: true
                },

                status: {
                    type: Sequelize.BOOLEAN,
                    allowNull: false,
                    defaultValue: true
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


    async down(queryInterface) {

        await queryInterface.dropTable(
            "users"
        );

    }

};