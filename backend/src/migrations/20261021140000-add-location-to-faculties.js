"use strict";

module.exports = {
    async up(queryInterface, Sequelize) {
        const columns = await queryInterface.describeTable("faculties");

        if (!columns.location) {
            await queryInterface.addColumn("faculties", "location", {
                type: Sequelize.STRING(120),
                allowNull: true
            });
        }
    },

    async down(queryInterface) {
        const columns = await queryInterface.describeTable("faculties");

        if (columns.location) {
            await queryInterface.removeColumn("faculties", "location");
        }
    }
};
