"use strict";

module.exports = {

    async up(queryInterface, Sequelize) {

        await queryInterface.createTable(
            "faculties",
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

                slug: {
                    type: Sequelize.STRING(160),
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
            "faculties",
            ["university_id"],
            {
                name: "faculties_university_idx"
            }
        );


        await queryInterface.addIndex(
            "faculties",
            ["slug"],
            {
                name: "faculties_slug_unique",
                unique: true
            }
        );

    },


    async down(queryInterface) {
        await queryInterface.dropTable("faculties");
    }

};
