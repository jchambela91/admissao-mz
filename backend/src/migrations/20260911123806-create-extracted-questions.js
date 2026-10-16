"use strict";

module.exports = {

    async up(queryInterface, Sequelize) {

        await queryInterface.createTable(
            "extracted_questions",
            {
                id: {
                    type: Sequelize.INTEGER,
                    autoIncrement: true,
                    primaryKey: true,
                    allowNull: false
                },

                extraction_job_id: {
                    type: Sequelize.INTEGER,
                    allowNull: false,

                    references: {
                        model: "exam_extraction_jobs",
                        key: "id"
                    },

                    onUpdate: "CASCADE",
                    onDelete: "CASCADE"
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

                topic_id: {
                    type: Sequelize.INTEGER,
                    allowNull: true,

                    references: {
                        model: "topics",
                        key: "id"
                    },

                    onUpdate: "CASCADE",
                    onDelete: "SET NULL"
                },

                question_number: {
                    type: Sequelize.INTEGER,
                    allowNull: true
                },

                statement: {
                    type: Sequelize.TEXT,
                    allowNull: false
                },

                difficulty: {
                    type: Sequelize.ENUM(
                        "easy",
                        "medium",
                        "hard"
                    ),
                    allowNull: true
                },

                explanation: {
                    type: Sequelize.TEXT,
                    allowNull: true
                },

                page_number: {
                    type: Sequelize.INTEGER,
                    allowNull: true
                },

                image: {
                    type: Sequelize.STRING(500),
                    allowNull: true
                },

                confidence: {
                    type: Sequelize.DECIMAL(5, 4),
                    allowNull: true
                },

                status: {
                    type: Sequelize.ENUM(
                        "pending",
                        "approved",
                        "rejected"
                    ),
                    allowNull: false,
                    defaultValue: "pending"
                },

                approved_question_id: {
                    type: Sequelize.INTEGER,
                    allowNull: true,

                    references: {
                        model: "questions",
                        key: "id"
                    },

                    onUpdate: "CASCADE",
                    onDelete: "SET NULL"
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
            "extracted_questions"
        );

    }

};