"use strict";
module.exports = {
 async up(queryInterface, Sequelize) {
    await queryInterface.addColumn("clients", "password", {
        type: Sequelize.STRING(255),
        allowNull: true,
        after: "profession"
    });

    await queryInterface.addColumn("clients", "status", {
        type: Sequelize.ENUM("active", "inactive"),
        allowNull: false,
        defaultValue: "active",
        after: "password"
    });
},

async down(queryInterface) {
    await queryInterface.removeColumn("clients", "status");
    await queryInterface.removeColumn("clients", "password");
}
}