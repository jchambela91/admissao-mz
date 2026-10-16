"use strict";

module.exports = {

    async up(queryInterface, Sequelize) {

        await queryInterface.createTable(
            "extracted_question_options",
            {
                id: {
                    type: Sequelize.INTEGER,
                    autoIncrement: true,
                    primaryKey: true,
                    allowNull: false
                },

                extracted_question_id: {
                    type: Sequelize.INTEGER,
                    allowNull: false,

                    references: {
                        model: "extracted_questions",
                        key: "id"
                    },

                    onUpdate: "CASCADE",
                    onDelete: "CASCADE"
                },

                option_letter: {
                    type: Sequelize.STRING(5),
                    allowNull: false
                },

                option_text: {
                    type: Sequelize.TEXT,
                    allowNull: true
                },

                image: {
                    type: Sequelize.STRING(500),
                    allowNull: true
                },

                is_correct: {
                    type: Sequelize.BOOLEAN,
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
            "extracted_question_options",
            [
                "extracted_question_id",
                "option_letter"
            ],
            {
                unique: true,
                name:
                    "extracted_question_option_unique"
            }
        );

    },

    async down(queryInterface) {

        await queryInterface.dropTable(
            "extracted_question_options"
        );

    }

};