"use strict";

module.exports = {

    async up(queryInterface, Sequelize) {

        await queryInterface.createTable(
            "exam_attempts",
            {
                id: {
                    type: Sequelize.INTEGER,
                    allowNull: false,
                    autoIncrement: true,
                    primaryKey: true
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

                user_id: {
                    type: Sequelize.INTEGER,
                    allowNull: false,

                    references: {
                        model: "users",
                        key: "id"
                    },

                    onUpdate: "CASCADE",
                    onDelete: "CASCADE"
                },

                started_at: {
                    type: Sequelize.DATE,
                    allowNull: false
                },

                expires_at: {
                    type: Sequelize.DATE,
                    allowNull: true
                },

                submitted_at: {
                    type: Sequelize.DATE,
                    allowNull: true
                },

                status: {
                    type: Sequelize.ENUM(
                        "in_progress",
                        "submitted",
                        "expired",
                        "cancelled"
                    ),
                    allowNull: false,
                    defaultValue: "in_progress"
                },

                total_questions: {
                    type: Sequelize.INTEGER,
                    allowNull: false,
                    defaultValue: 0
                },

                answered_questions: {
                    type: Sequelize.INTEGER,
                    allowNull: false,
                    defaultValue: 0
                },

                correct_answers: {
                    type: Sequelize.INTEGER,
                    allowNull: false,
                    defaultValue: 0
                },

                wrong_answers: {
                    type: Sequelize.INTEGER,
                    allowNull: false,
                    defaultValue: 0
                },

                unanswered_questions: {
                    type: Sequelize.INTEGER,
                    allowNull: false,
                    defaultValue: 0
                },

                score: {
                    type: Sequelize.DECIMAL(8, 2),
                    allowNull: false,
                    defaultValue: 0
                },

                total_marks: {
                    type: Sequelize.DECIMAL(8, 2),
                    allowNull: false,
                    defaultValue: 0
                },

                percentage: {
                    type: Sequelize.DECIMAL(5, 2),
                    allowNull: false,
                    defaultValue: 0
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


        await queryInterface.addIndex(
            "exam_attempts",
            ["exam_id"]
        );


        await queryInterface.addIndex(
            "exam_attempts",
            ["user_id"]
        );


        await queryInterface.addIndex(
            "exam_attempts",
            [
                "user_id",
                "exam_id",
                "status"
            ],
            {
                name:
                    "exam_attempt_user_exam_status_idx"
            }
        );

    },


    async down(queryInterface) {

        await queryInterface.dropTable(
            "exam_attempts"
        );

    }

};