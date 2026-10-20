"use strict";

module.exports = {

    async up(queryInterface, Sequelize) {

        await queryInterface.createTable(
            "student_answers",
            {
                id: {
                    type: Sequelize.INTEGER,
                    allowNull: false,
                    autoIncrement: true,
                    primaryKey: true
                },

                exam_attempt_id: {
                    type: Sequelize.INTEGER,
                    allowNull: false,

                    references: {
                        model: "exam_attempts",
                        key: "id"
                    },

                    onUpdate: "CASCADE",
                    onDelete: "CASCADE"
                },

                exam_question_id: {
                    type: Sequelize.INTEGER,
                    allowNull: false,

                    references: {
                        model: "exam_questions",
                        key: "id"
                    },

                    onUpdate: "CASCADE",
                    onDelete: "CASCADE"
                },

                selected_option_id: {
                    type: Sequelize.INTEGER,
                    allowNull: true,

                    references: {
                        model: "question_options",
                        key: "id"
                    },

                    onUpdate: "CASCADE",
                    onDelete: "SET NULL"
                },

                is_correct: {
                    type: Sequelize.BOOLEAN,
                    allowNull: true
                },

                marks_awarded: {
                    type: Sequelize.DECIMAL(8, 2),
                    allowNull: false,
                    defaultValue: 0
                },

                answered_at: {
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


        await queryInterface.addIndex(
            "student_answers",
            [
                "exam_attempt_id",
                "exam_question_id"
            ],
            {
                unique: true,
                name:
                    "student_answer_attempt_question_unique"
            }
        );

    },


    async down(queryInterface) {

        await queryInterface.dropTable(
            "student_answers"
        );

    }

};