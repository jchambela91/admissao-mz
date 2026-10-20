"use strict";

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("student_progress", {
            id: {
                type: Sequelize.INTEGER,
                autoIncrement: true,
                primaryKey: true,
                allowNull: false
            },

            client_id: {
                type: Sequelize.INTEGER,
                allowNull: false,
                references: { model: "clients", key: "id" },
                onUpdate: "CASCADE",
                onDelete: "CASCADE"
            },

            study_material_id: {
                type: Sequelize.INTEGER,
                allowNull: false,
                references: { model: "study_materials", key: "id" },
                onUpdate: "CASCADE",
                onDelete: "CASCADE"
            },

            subject_id: {
                type: Sequelize.INTEGER,
                allowNull: false,
                references: { model: "subjects", key: "id" },
                onUpdate: "CASCADE",
                onDelete: "CASCADE"
            },

            opened_at: {
                type: Sequelize.DATE,
                allowNull: false
            },

            created_at: {
                type: Sequelize.DATE,
                allowNull: false
            },

            updated_at: {
                type: Sequelize.DATE,
                allowNull: false
            }
        });

        // Um aluno só conta um "aberto" por material —
        // garante progresso idempotente.
        await queryInterface.addConstraint(
            "student_progress",
            {
                fields: ["client_id", "study_material_id"],
                type: "unique",
                name: "student_progress_client_material_unique"
            }
        );

        await queryInterface.addIndex(
            "student_progress",
            ["client_id", "subject_id"],
            { name: "student_progress_client_subject" }
        );
    },

    async down(queryInterface) {
        await queryInterface.dropTable("student_progress");
    }
};
