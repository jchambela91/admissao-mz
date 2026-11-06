"use strict";

module.exports = {
    async up(queryInterface, Sequelize) {
        const examColumns = await queryInterface.describeTable("exams");
        if (examColumns.status) {
            await queryInterface.changeColumn("exams", "status", {
                type: Sequelize.ENUM("draft", "processing", "review", "published", "failed", "inactive"),
                allowNull: false,
                defaultValue: "draft"
            });
        }

    },

    async down(queryInterface, Sequelize) {
        const examColumns = await queryInterface.describeTable("exams");
        if (examColumns.status) {
            await queryInterface.changeColumn("exams", "status", {
                type: Sequelize.ENUM("draft", "processing", "review", "published", "failed"),
                allowNull: false,
                defaultValue: "draft"
            });
        }

    }
};
