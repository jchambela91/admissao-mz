"use strict";

// =====================================================
// EXAMES SÓ DE CATÁLOGO (EXAMES RESOLVIDOS)
//
// Alguns exames existem apenas para venda dos PDFs
// resolvidos: não têm questões interactivas porque o
// material recebido é a digitalização do caderno.
//
// catalog_only = 1 -> publicável sem questões, fora das
// listas de treino, visível no painel de exames resolvidos.
// =====================================================

module.exports = {
    async up(queryInterface, Sequelize) {
        const columns = await queryInterface.describeTable("exams");

        if (!columns.catalog_only) {
            await queryInterface.addColumn("exams", "catalog_only", {
                type: Sequelize.BOOLEAN,
                allowNull: false,
                defaultValue: false,
                after: "status"
            });
        }
    },

    async down(queryInterface) {
        const columns = await queryInterface.describeTable("exams");

        if (columns.catalog_only) {
            await queryInterface.removeColumn("exams", "catalog_only");
        }
    }
};
