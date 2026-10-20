"use strict";

module.exports = {

    async up(queryInterface, Sequelize) {

        await queryInterface.createTable(
            "exam_questions",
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

                question_id: {
                    type: Sequelize.INTEGER,
                    allowNull: false,

                    references: {
                        model: "questions",
                        key: "id"
                    },

                    onUpdate: "CASCADE",
                    onDelete: "CASCADE"
                },

                question_number: {
                    type: Sequelize.INTEGER,
                    allowNull: false
                },

                marks: {
                    type: Sequelize.DECIMAL(5, 2),
                    allowNull: false,
                    defaultValue: 1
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
            "exam_questions",
            [
                "exam_id",
                "question_id"
            ],
            {
                unique: true,
                name: "exam_question_unique"
            }
        );


        await queryInterface.addIndex(
            "exam_questions",
            [
                "exam_id",
                "question_number"
            ],
            {
                unique: true,
                name: "exam_question_number_unique"
            }
        );

    },


    async down(queryInterface) {

        await queryInterface.dropTable(
            "exam_questions"
        );

    }

};