"use strict";

module.exports = {

    async up(queryInterface, Sequelize) {

        await queryInterface.addColumn(
            "exam_documents",
            "document_type",
            {
                type: Sequelize.ENUM("exam", "answer_key"),
                allowNull: false,
                defaultValue: "exam"
            }
        );


        await queryInterface.addColumn(
            "exam_documents",
            "parsed_answers",
            {
                type: Sequelize.TEXT,
                allowNull: true
            }
        );

    },


    async down(queryInterface) {

        await queryInterface.removeColumn("exam_documents", "parsed_answers");
        await queryInterface.removeColumn("exam_documents", "document_type");

    }

};
