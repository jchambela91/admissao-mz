'use strict';

module.exports = {
 async up(queryInterface, Sequelize) {
    await queryInterface.addColumn("transactions", "status", {
        type: Sequelize.ENUM("active", "cancelled"),
        allowNull: false,
        defaultValue: "active"
    });

    await queryInterface.addColumn("transactions", "cancelled_at", {
        type: Sequelize.DATE,
        allowNull: true
    });
},

 async down(queryInterface) {
    await queryInterface.removeColumn("transactions", "cancelled_at");
    await queryInterface.removeColumn("transactions", "status");
}
};
