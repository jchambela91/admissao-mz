"use strict";

module.exports = {

    async up(queryInterface, Sequelize) {

        await queryInterface.renameTable(
            "transitions",
            "transactions"
        );

    },

    async down(queryInterface, Sequelize) {

        await queryInterface.renameTable(
            "transactions",
            "transitions"
        );

    }

};