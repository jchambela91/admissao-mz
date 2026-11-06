"use strict";

// =====================================================
// PAINEL "EXAMES RESOLVIDOS" + PAGAMENTO POR e-MOLA
//
// O painel de exames resolvidos usa a mesma maquinaria
// dos painéis de bolsas e CV (panel_settings + panel_accesses),
// com taxa única de 150 MT.
//
// O provider passa a aceitar 'emola' além de 'mpesa':
// o pedido segue o mesmo circuito pendente -> activo, e o
// acesso só abre depois da confirmação do pagamento.
// =====================================================

const PANEL_VALUES = ["scholarships", "cv", "solved_exams"];

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.changeColumn("panel_settings", "panel", {
            type: Sequelize.ENUM(...PANEL_VALUES),
            allowNull: false
        });

        await queryInterface.changeColumn("panel_accesses", "panel", {
            type: Sequelize.ENUM(...PANEL_VALUES),
            allowNull: false
        });

        await queryInterface.changeColumn("panel_accesses", "provider", {
            type: Sequelize.ENUM("mpesa", "emola"),
            allowNull: false,
            defaultValue: "mpesa"
        });

        // Cria já a configuração do painel para o admin poder
        // ver/alterar o preço. O serviço também a cria à
        // primeira leitura, mas assim a linha existe depois
        // da migração.
        const [existing] = await queryInterface.sequelize.query(
            "SELECT id FROM panel_settings WHERE panel = 'solved_exams' LIMIT 1"
        );

        if (!existing.length) {
            await queryInterface.bulkInsert("panel_settings", [{
                panel: "solved_exams",
                title: "Exames Resolvidos",
                amount: 150,
                subscriber_amount: 0,
                currency: "MZN",
                active: true,
                created_at: new Date(),
                updated_at: new Date()
            }]);
        }
    },

    async down(queryInterface, Sequelize) {
        await queryInterface.sequelize.query(
            "DELETE FROM panel_accesses WHERE panel = 'solved_exams'"
        );
        await queryInterface.sequelize.query(
            "DELETE FROM panel_settings WHERE panel = 'solved_exams'"
        );

        await queryInterface.changeColumn("panel_accesses", "provider", {
            type: Sequelize.ENUM("mpesa"),
            allowNull: false,
            defaultValue: "mpesa"
        });

        await queryInterface.changeColumn("panel_accesses", "panel", {
            type: Sequelize.ENUM("scholarships", "cv"),
            allowNull: false
        });

        await queryInterface.changeColumn("panel_settings", "panel", {
            type: Sequelize.ENUM("scholarships", "cv"),
            allowNull: false
        });
    }
};
