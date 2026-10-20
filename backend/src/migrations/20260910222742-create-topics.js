"use strict";

module.exports = {

    async up(queryInterface, Sequelize) {

        await queryInterface.createTable(
            "topics",
            {
                id: {
                    type: Sequelize.INTEGER,
                    allowNull: false,
                    autoIncrement: true,
                    primaryKey: true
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

                name: {
                    type: Sequelize.STRING(150),
                    allowNull: false
                },

                slug: {
                    type: Sequelize.STRING(180),
                    allowNull: false
                },

                description: {
                    type: Sequelize.TEXT,
                    allowNull: true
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


        await queryInterface.addIndex(
            "topics",
            [
                "subject_id",
                "slug"
            ],
            {
                unique: true,
                name: "topics_subject_slug_unique"
            }
        );

    },


    async down(queryInterface) {

        await queryInterface.dropTable(
            "topics"
        );

    }

};