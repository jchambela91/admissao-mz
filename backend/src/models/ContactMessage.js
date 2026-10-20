import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

// =====================================================
// MENSAGEM DE CONTACTO
// Recebida pelo formulário público /contacto e lida
// pelo administrador no painel.
// =====================================================
const ContactMessage = sequelize.define(
    "ContactMessage",
    {
        id: {
            type: DataTypes.INTEGER,
            autoIncrement: true,
            primaryKey: true
        },

        name: {
            type: DataTypes.STRING(150),
            allowNull: false
        },

        email: {
            type: DataTypes.STRING(150),
            allowNull: false,

            validate: {
                isEmail: true
            }
        },

        subject: {
            type: DataTypes.STRING(200),
            allowNull: true
        },

        message: {
            type: DataTypes.TEXT,
            allowNull: false
        },

        status: {
            type: DataTypes.ENUM("new", "read"),
            allowNull: false,
            defaultValue: "new"
        }
    },
    {
        tableName: "contact_messages",
        timestamps: true,
        underscored: true
    }
);

export default ContactMessage;
