"use strict";

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("study_materials", {
            id: {
                type: Sequelize.INTEGER,
                autoIncrement: true,
                primaryKey: true,
                allowNull: false
            },

            subject_id: {
                type: Sequelize.INTEGER,
                allowNull: false,
                references: { model: "subjects", key: "id" },
                onUpdate: "CASCADE",
                onDelete: "CASCADE"
            },

            topic_id: {
                type: Sequelize.INTEGER,
                allowNull: true,
                references: { model: "topics", key: "id" },
                onUpdate: "CASCADE",
                onDelete: "SET NULL"
            },

            title: {
                type: Sequelize.STRING(200),
                allowNull: false
            },

            description: {
                type: Sequelize.TEXT,
                allowNull: true
            },

            type: {
                type: Sequelize.ENUM("pdf", "link"),
                allowNull: false,
                defaultValue: "pdf"
            },

            external_url: {
                type: Sequelize.STRING(500),
                allowNull: true
            },

            file_name: {
                type: Sequelize.STRING(255),
                allowNull: true
            },

            original_name: {
                type: Sequelize.STRING(255),
                allowNull: true
            },

            file_path: {
                type: Sequelize.STRING(500),
                allowNull: true
            },

            file_type: {
                type: Sequelize.STRING(100),
                allowNull: true
            },

            file_size: {
                type: Sequelize.BIGINT,
                allowNull: true
            },

            status: {
                type: Sequelize.ENUM("active", "inactive"),
                allowNull: false,
                defaultValue: "active"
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

        await queryInterface.addIndex(
            "study_materials",
            ["subject_id"],
            { name: "study_materials_subject_id" }
        );
    },

    async down(queryInterface) {
        await queryInterface.dropTable("study_materials");
    }
};
