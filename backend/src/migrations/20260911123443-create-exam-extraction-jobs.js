"use strict";

module.exports = {

    async up(queryInterface, Sequelize) {

        await queryInterface.createTable(
            "exam_extraction_jobs",
            {
                id: {
                    type: Sequelize.INTEGER,
                    autoIncrement: true,
                    primaryKey: true,
                    allowNull: false
                },

                exam_document_id: {
                    type: Sequelize.INTEGER,
                    allowNull: false,

                    references: {
                        model: "exam_documents",
                        key: "id"
                    },

                    onUpdate: "CASCADE",
                    onDelete: "CASCADE"
                },

                status: {
                    type: Sequelize.ENUM(
                        "pending",
                        "processing",
                        "completed",
                        "failed"
                    ),
                    allowNull: false,
                    defaultValue: "pending"
                },

                total_pages: {
                    type: Sequelize.INTEGER,
                    allowNull: true
                },

                processed_pages: {
                    type: Sequelize.INTEGER,
                    allowNull: false,
                    defaultValue: 0
                },

                total_questions: {
                    type: Sequelize.INTEGER,
                    allowNull: false,
                    defaultValue: 0
                },

                error_message: {
                    type: Sequelize.TEXT,
                    allowNull: true
                },

                started_at: {
                    type: Sequelize.DATE,
                    allowNull: true
                },

                completed_at: {
                    type: Sequelize.DATE,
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
            "exam_extraction_jobs"
        );

    }

};