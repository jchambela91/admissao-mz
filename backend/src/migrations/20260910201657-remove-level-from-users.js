"use strict";

module.exports = {
    async up(queryInterface, Sequelize) {

        await queryInterface.removeColumn(
            "users",
            "level"
        );

    },

    async down(queryInterface, Sequelize) {

        await queryInterface.addColumn(
            "users",
            "level",
            {
                type: Sequelize.INTEGER,
                allowNull: true
            }
        );

    }
};