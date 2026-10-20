"use strict";

module.exports = {

    async up(queryInterface, Sequelize) {

        await queryInterface.createTable(
            "exam_documents",
            {
                id: {
                    type: Sequelize.INTEGER,
                    autoIncrement: true,
                    primaryKey: true,
                    allowNull: false
                },

                exam_id: {
                    type: Sequelize.INTEGER,
                    allowNull: false,

                    references: {
                        model: "exams",
                        key: "id"
                    },

                    onUpdate: "CASCADE",
                    onDelete: "CASCADE"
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

                pages: {
                    type: Sequelize.INTEGER,
                    allowNull: true
                },

                status: {
                    type: Sequelize.ENUM(
                        "uploaded",
                        "processing",
                        "processed",
                        "failed"
                    ),
                    allowNull: false,
                    defaultValue: "uploaded"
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
            "exam_documents"
        );

    }

};