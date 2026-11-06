import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const CvProfile = sequelize.define("CvProfile", {
    id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true
    },

    client_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        unique: true
    },

    template: {
        type: DataTypes.STRING(40),
        allowNull: false,
        defaultValue: "moderno"
    },

    data: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: {},
        get() {
            const raw = this.getDataValue("data");

            if (typeof raw === "string") {
                try {
                    return JSON.parse(raw);
                } catch (error) {
                    return {};
                }
            }

            return raw || {};
        },
        set(value) {
            this.setDataValue("data", value && typeof value === "object" ? value : {});
        }
    }
}, {
    tableName: "cv_profiles",
    timestamps: true,
    underscored: true
});

export default CvProfile;
