import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const ScholarshipApplication = sequelize.define("ScholarshipApplication", {
    id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true
    },

    scholarship_id: {
        type: DataTypes.INTEGER,
        allowNull: false
    },

    client_id: {
        type: DataTypes.INTEGER,
        allowNull: false
    },

    motivation: {
        type: DataTypes.TEXT,
        allowNull: false
    },

    average: {
        type: DataTypes.DECIMAL(5, 2),
        allowNull: true
    },

    status: {
        type: DataTypes.ENUM("submitted", "under_review", "approved", "rejected"),
        allowNull: false,
        defaultValue: "submitted"
    }
}, {
    tableName: "scholarship_applications",
    timestamps: true,
    underscored: true,
    indexes: [
        {
            unique: true,
            fields: ["scholarship_id", "client_id"]
        }
    ]
});

export default ScholarshipApplication;
