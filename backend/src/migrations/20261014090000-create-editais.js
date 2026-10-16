"use strict";

module.exports = {

    async up(queryInterface, Sequelize) {

        await queryInterface.createTable(
            "editais",
            {
                id: {
                    type: Sequelize.INTEGER,
                    autoIncrement: true,
                    primaryKey: true,
                    allowNull: false
                },

                university_id: {
                    type: Sequelize.INTEGER,
                    allowNull: false,

                    references: {
                        model: "universities",
                        key: "id"
                    },

                    onUpdate: "CASCADE",
                    onDelete: "CASCADE"
                },

                title: {
                    type: Sequelize.STRING(255),
                    allowNull: false
                },

                file_name: {
                    type: Sequelize.STRING(255),
                    allowNull: false
                },

                original_name: {
                    type: Sequelize.STRING(255),
                    allowNull: false
                },

                file_path: {
                    type: Sequelize.STRING(500),
                    allowNull: false
                },

                file_type: {
                    type: Sequelize.STRING(100),
                    allowNull: false
                },

                file_size: {
                    type: Sequelize.BIGINT,
                    allowNull: true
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
            "editais"
        );

    }

};
