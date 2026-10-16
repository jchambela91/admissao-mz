"use strict";

module.exports = {

    async up(queryInterface, Sequelize) {

        await queryInterface.addColumn(
            "courses",
            "faculty_id",
            {
                type: Sequelize.INTEGER,
                allowNull: true,

                references: {
                    model: "faculties",
                    key: "id"
                },

                onUpdate: "CASCADE",
                onDelete: "SET NULL"
            }
        );


        await queryInterface.addIndex(
            "courses",
            ["faculty_id"],
            {
                name: "courses_faculty_idx"
            }
        );

    },


    async down(queryInterface) {
        await queryInterface.removeColumn("courses", "faculty_id");
    }

};
