import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const PromoVideo = sequelize.define("PromoVideo", {
    id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true
    },

    title: {
        type: DataTypes.STRING(150),
        allowNull: false
    },

    description: {
        type: DataTypes.TEXT,
        allowNull: true
    },

    video_url: {
        type: DataTypes.STRING(500),
        allowNull: false
    },

    thumbnail_url: {
        type: DataTypes.STRING(500),
        allowNull: true
    },

    // Vídeos de divulgação têm no máximo 2 minutos.
    duration_seconds: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 60
    },

    status: {
        type: DataTypes.ENUM("draft", "published"),
        allowNull: false,
        defaultValue: "draft"
    },

    sort_order: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0
    }
}, {
    tableName: "promo_videos",
    timestamps: true,
    underscored: true
});

export default PromoVideo;
