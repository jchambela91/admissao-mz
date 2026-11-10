"use strict";

// =====================================================
// PAGAMENTOS MANUAIS + REFERÊNCIAS POR TIPO
//
// A subscrição deixa de depender da API M-Pesa: o aluno
// escolhe o plano, recebe uma referência e o admin valida
// manualmente em /subscriptions.
//
// Códigos de plano:
//   monthly      -> 350 MT / 30 dias
//   fortnightly  -> 170 MT / 15 dias
//
// A referência é gerada no servidor e codifica o tipo:
//   SUB-M-...  subscrição mensal
//   SUB-Q-...  subscrição quinzenal
//   PNL-...    acesso a painel (exames resolvidos)
// =====================================================

module.exports = {
    async up(queryInterface, Sequelize) {
        const planColumns = await queryInterface.describeTable("subscription_plans");

     if (!planColumns.code) {
    await queryInterface.addColumn("subscription_plans", "code", {
        type: Sequelize.STRING(20),
        allowNull: true,
        after: "id"
    });
}

const planIndexes = await queryInterface.showIndex("subscription_plans");

const hasCodeIndex = planIndexes.some(
    (index) => index.name === "subscription_plans_code_unique"
);

if (!hasCodeIndex) {
    await queryInterface.addIndex("subscription_plans", ["code"], {
        unique: true,
        name: "subscription_plans_code_unique"
    });
}

        // O plano existente passa a ser o mensal, com o preço actual.
      await queryInterface.sequelize.query(
    "UPDATE subscription_plans SET code = 'monthly', duration_days = 30, updated_at = NOW() WHERE code IS NULL ORDER BY id ASC LIMIT 1"
);

        const [fortnightly] = await queryInterface.sequelize.query(
            "SELECT id FROM subscription_plans WHERE code = 'fortnightly' LIMIT 1"
        );
if (!fortnightly.length) {
    await queryInterface.bulkInsert("subscription_plans", [{
        code: "fortnightly",
        name: "Subscrição quinzenal",
        amount: 170,
        currency: "MZN",
        duration_days: 15,
        active: true,
        created_at: new Date(),
        updated_at: new Date()
    }]);
}

        const paymentColumns = await queryInterface.describeTable("subscription_payments");

        if (!paymentColumns.proof_reference) {
            await queryInterface.addColumn("subscription_payments", "proof_reference", {
                type: Sequelize.STRING(150),
                allowNull: true,
                after: "provider_reference"
            });
        }

        if (!paymentColumns.reviewed_by) {
            await queryInterface.addColumn("subscription_payments", "reviewed_by", {
                type: Sequelize.INTEGER,
                allowNull: true,
                after: "proof_reference"
            });
        }

        if (!paymentColumns.reviewed_at) {
            await queryInterface.addColumn("subscription_payments", "reviewed_at", {
                type: Sequelize.DATE,
                allowNull: true,
                after: "reviewed_by"
            });
        }

        const accessColumns = await queryInterface.describeTable("panel_accesses");

        if (!accessColumns.proof_reference) {
            await queryInterface.addColumn("panel_accesses", "proof_reference", {
                type: Sequelize.STRING(150),
                allowNull: true,
                after: "reference"
            });
        }
    },

  async down() {
    throw new Error(
        "Esta migration não pode ser revertida automaticamente. " +
        "A reversão exige um procedimento manual para preservar os dados de pagamentos e subscrições."
    );
}
};
