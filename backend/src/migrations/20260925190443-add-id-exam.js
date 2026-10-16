
"use strict";

const { Sequelize } = require("sequelize");

module.exports = {
 async up(queryInterface,Sequelize) {

    // =====================================================
    // USER_ID DEIXA DE SER OBRIGATÓRIO
    // =====================================================

    await queryInterface.changeColumn(
        "exam_attempts",
        "user_id",
        {
            type: Sequelize.INTEGER,
            allowNull: true
        }
    );


    // =====================================================
    // ADICIONAR CLIENT_ID
    // =====================================================

    await queryInterface.addColumn(
        "exam_attempts",
        "client_id",
        {
            type: Sequelize.INTEGER,
            allowNull: true,
            references: {
                model: "clients",
                key: "id"
            },
            onUpdate: "CASCADE",
            onDelete: "CASCADE"
        }
    );


    // =====================================================
    // ÍNDICE
    // =====================================================

    await queryInterface.addIndex(
        "exam_attempts",
        ["client_id"],
        {
            name:
                "exam_attempts_client_id_index"
        }
    );
}
,

async down(queryInterface) {

    await queryInterface.removeIndex(
        "exam_attempts",
        "exam_attempts_client_id_index"
    );


    await queryInterface.removeColumn(
        "exam_attempts",
        "client_id"
    );


    await queryInterface.changeColumn(
        "exam_attempts",
        "user_id",
        {
            type: Sequelize.INTEGER,
            allowNull: false
        }
    );
}
}
