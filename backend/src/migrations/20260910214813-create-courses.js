"use strict";

module.exports = {

    async up(queryInterface, Sequelize) {

        await queryInterface.createTable(
            "courses",
            {
                id: {
                    type: Sequelize.INTEGER,
                    allowNull: false,
                    autoIncrement: true,
                    primaryKey: true
                },

                university_id: {
                    type: Sequelize.INTEGER,
                    allowNull: false,

                    references: {
                        model: "universities",
                        key: "id"
                    },

                    onUpdate: "CASCADE",
                    onDelete: "CASCADE"
                },

                name: {
                    type: Sequelize.STRING(150),
                    allowNull: false
                },

                short_name: {
                    type: Sequelize.STRING(50),
                    allowNull: true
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
            "courses",
            [
                "university_id",
                "slug"
            ],
            {
                unique: true,
                name: "courses_university_slug_unique"
            }
        );

    },


    async down(queryInterface) {

        await queryInterface.dropTable(
            "courses"
        );

    }

};