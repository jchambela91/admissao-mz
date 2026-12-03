"use strict";

/**
 * Canal do código de confirmação (SMS ou email).
 * Usado pelo cadastro com verificação e pelo login por OTP.
 */
module.exports = {
    async up(queryInterface, Sequelize) {
        const description = await queryInterface.describeTable("client_login_codes");

        if (description.channel) {
            return;
        }

        await queryInterface.addColumn("client_login_codes", "channel", {
            type: Sequelize.ENUM("sms", "email"),
            allowNull: false,
            defaultValue: "sms"
        });
    },

    async down(queryInterface) {
        await queryInterface.removeColumn("client_login_codes", "channel");
    }
};
