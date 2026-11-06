"use strict";

module.exports = {
    async up(queryInterface, Sequelize) {

        await queryInterface.createTable(
            "recommendations",
            {
                id: {
                    allowNull: false,
                    autoIncrement: true,
                    primaryKey: true,
                    type: Sequelize.INTEGER
                },

                client_id: {
                    type: Sequelize.INTEGER,
                    allowNull: false,
                    references: {
                        model: "clients",
                        key: "id"
                    },
                    onUpdate: "CASCADE",
                    onDelete: "CASCADE"
                },

                recommended_client_id: {
                    type: Sequelize.INTEGER,
                    allowNull: true,
                    references: {
                        model: "clients",
                        key: "id"
                    },
                    onUpdate: "CASCADE",
                    onDelete: "SET NULL"
                },

                name: {
                    type: Sequelize.STRING(150),
                    allowNull: false
                },

                email: {
                    type: Sequelize.STRING(150),
                    allowNull: false
                },

                token: {
                    type: Sequelize.STRING(64),
                    allowNull: false,
                    unique: true
                },

                accepted_at: {
                    type: Sequelize.DATE,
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

        await queryInterface.addIndex(
            "recommendations",
            ["client_id"]
        );

        await queryInterface.addIndex(
            "recommendations",
            ["email"]
        );

        await queryInterface.addIndex(
            "recommendations",
            ["client_id", "email"],
            {
                unique: true,
                name: "recommendations_client_email_unique"
            }
        );
    },


    async down(queryInterface) {
        await queryInterface.dropTable("recommendations");
    }

};
