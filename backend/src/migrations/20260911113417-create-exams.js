"use strict";

module.exports = {

    async up(queryInterface, Sequelize) {

        await queryInterface.createTable(
            "exams",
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
                    onDelete: "RESTRICT"
                },

                subject_id: {
                    type: Sequelize.INTEGER,
                    allowNull: false,

                    references: {
                        model: "subjects",
                        key: "id"
                    },

                    onUpdate: "CASCADE",
                    onDelete: "RESTRICT"
                },

                title: {
                    type: Sequelize.STRING(180),
                    allowNull: false
                },

                year: {
                    type: Sequelize.INTEGER,
                    allowNull: false
                },

                exam_type: {
                    type: Sequelize.ENUM(
                        "admission",
                        "mock",
                        "practice"
                    ),
                    allowNull: false,
                    defaultValue: "admission"
                },

                duration_minutes: {
                    type: Sequelize.INTEGER,
                    allowNull: true
                },

                total_marks: {
                    type: Sequelize.DECIMAL(6, 2),
                    allowNull: true
                },

                total_questions: {
                    type: Sequelize.INTEGER,
                    allowNull: false,
                    defaultValue: 0
                },

                status: {
                    type: Sequelize.ENUM(
                        "draft",
                        "processing",
                        "review",
                        "published",
                        "failed"
                    ),
                    allowNull: false,
                    defaultValue: "draft"
                },

                description: {
                    type: Sequelize.TEXT,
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
            "exams"
        );

    }

};