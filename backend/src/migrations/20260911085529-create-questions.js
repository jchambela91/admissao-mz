"use strict";

module.exports = {

    async up(queryInterface, Sequelize) {

        await queryInterface.createTable(
            "questions",
            {
                id: {
                    type: Sequelize.INTEGER,
                    allowNull: false,
                    autoIncrement: true,
                    primaryKey: true
                },

                topic_id: {
                    type: Sequelize.INTEGER,
                    allowNull: false,

                    references: {
                        model: "topics",
                        key: "id"
                    },

                    onUpdate: "CASCADE",
                    onDelete: "CASCADE"
                },

                statement: {
                    type: Sequelize.TEXT,
                    allowNull: false
                },

                type: {
                    type: Sequelize.ENUM(
                        "multiple_choice",
                        "true_false"
                    ),
                    allowNull: false,
                    defaultValue: "multiple_choice"
                },

                difficulty: {
                    type: Sequelize.ENUM(
                        "easy",
                        "medium",
                        "hard"
                    ),
                    allowNull: false,
                    defaultValue: "medium"
                },

                explanation: {
                    type: Sequelize.TEXT,
                    allowNull: true
                },

                image: {
                    type: Sequelize.STRING(255),
                    allowNull: true
                },

                marks: {
                    type: Sequelize.DECIMAL(5, 2),
                    allowNull: false,
                    defaultValue: 1
                },

                status: {
                    type: Sequelize.BOOLEAN,
                    allowNull: false,
                    defaultValue: true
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
            "questions"
        );

    }

};