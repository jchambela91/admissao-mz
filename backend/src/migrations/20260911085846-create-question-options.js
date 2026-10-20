"use strict";

module.exports = {

    async up(queryInterface, Sequelize) {

        await queryInterface.createTable(
            "question_options",
            {
                id: {
                    type: Sequelize.INTEGER,
                    allowNull: false,
                    autoIncrement: true,
                    primaryKey: true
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

                option_letter: {
                    type: Sequelize.STRING(5),
                    allowNull: false
                },

                option_text: {
                    type: Sequelize.TEXT,
                    allowNull: false
                },

                image: {
                    type: Sequelize.STRING(255),
                    allowNull: true
                },

                is_correct: {
                    type: Sequelize.BOOLEAN,
                    allowNull: false,
                    defaultValue: false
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
            "question_options",
            [
                "question_id",
                "option_letter"
            ],
            {
                unique: true,
                name: "question_option_letter_unique"
            }
        );

    },


    async down(queryInterface) {

        await queryInterface.dropTable(
            "question_options"
        );

    }

};