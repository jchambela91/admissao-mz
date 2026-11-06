import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const Scholarship = sequelize.define("Scholarship", {
    id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true
    },

    title: {
        type: DataTypes.STRING(180),
        allowNull: false
    },

    provider: {
        type: DataTypes.STRING(150),
        allowNull: false
    },

    description: {
        type: DataTypes.TEXT,
        allowNull: false
    },

    eligibility: {
        type: DataTypes.TEXT,
        allowNull: true
    },

    benefits: {
        type: DataTypes.TEXT,
        allowNull: true
    },

    funding: {
        type: DataTypes.STRING(150),
        allowNull: true
    },

    location: {
        type: DataTypes.STRING(120),
        allowNull: true
    },

    level: {
        type: DataTypes.STRING(80),
        allowNull: true
    },

    deadline: {
        type: DataTypes.DATEONLY,
        allowNull: true
    },

    apply_url: {
        type: DataTypes.STRING(500),
        allowNull: true
    },

    status: {
        type: DataTypes.ENUM("draft", "published", "closed"),
        allowNull: false,
        defaultValue: "draft"
    },

    featured: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false
    }
}, {
    tableName: "scholarships",
    timestamps: true,
    underscored: true
});

export default Scholarship;
