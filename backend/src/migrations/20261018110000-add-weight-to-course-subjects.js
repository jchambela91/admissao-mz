"use strict";

module.exports = {
    async up(queryInterface, Sequelize) {
        const columns = await queryInterface.describeTable("course_subjects");
        if (!columns.weight) {
            await queryInterface.addColumn("course_subjects", "weight", {
                type: Sequelize.DECIMAL(5, 2),
                allowNull: false,
                defaultValue: 50
            });
        }
    },

    async down(queryInterface) {
        const columns = await queryInterface.describeTable("course_subjects");
        if (columns.weight) {
            await queryInterface.removeColumn("course_subjects", "weight");
        }
    }
};
