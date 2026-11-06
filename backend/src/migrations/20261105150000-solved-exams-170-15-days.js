"use strict";

// =====================================================
// EXAMES RESOLVIDOS: 170 MT / 15 DIAS
//
// O acesso deixa de ser vitalício: cada confirmação de
// pagamento grava expires_at = agora + 15 dias (o prazo
// é aplicado no PanelAccessService). Registos antigos
// ficam com expires_at NULL e mantêm o acesso que já
// tinham comprado.
// =====================================================

const ACCESS_PRICE = 170;
const PREVIOUS_PRICE = 150;

module.exports = {
    async up(queryInterface, Sequelize) {
        const columns = await queryInterface.describeTable("panel_accesses");

        if (!columns.expires_at) {
            await queryInterface.addColumn("panel_accesses", "expires_at", {
                type: Sequelize.DATE,
                allowNull: true,
                after: "activated_at"
            });
        }

        await queryInterface.sequelize.query(
            "UPDATE panel_settings SET amount = ?, updated_at = NOW() WHERE panel = 'solved_exams'",
            { replacements: [ACCESS_PRICE] }
        );
    },

    async down(queryInterface) {
        const columns = await queryInterface.describeTable("panel_accesses");

        if (columns.expires_at) {
            await queryInterface.removeColumn("panel_accesses", "expires_at");
        }

        await queryInterface.sequelize.query(
            "UPDATE panel_settings SET amount = ?, updated_at = NOW() WHERE panel = 'solved_exams'",
            { replacements: [PREVIOUS_PRICE] }
        );
    }
};
