"use strict";

module.exports = {

    async up(queryInterface, Sequelize) {

        await queryInterface.createTable(
            "course_subjects",
            {
                id: {
                    type: Sequelize.INTEGER,
                    allowNull: false,
                    autoIncrement: true,
                    primaryKey: true
                },

                course_id: {
                    type: Sequelize.INTEGER,
                    allowNull: false,

                    references: {
                        model: "courses",
                        key: "id"
                    },

                    onUpdate: "CASCADE",
                    onDelete: "CASCADE"
                },

                subject_id: {
                    type: Sequelize.INTEGER,
                    allowNull: false,

                    references: {
                        model: "subjects",
                        key: "id"
                    },

                    onUpdate: "CASCADE",
                    onDelete: "CASCADE"
                },

                required: {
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


        await queryInterface.addIndex(
            "course_subjects",
            [
                "course_id",
                "subject_id"
            ],
            {
                unique: true,
                name: "course_subject_unique"
            }
        );

    },


    async down(queryInterface) {

        await queryInterface.dropTable(
            "course_subjects"
        );

    }

};