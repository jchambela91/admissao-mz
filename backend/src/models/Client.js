import {DataTypes} from "sequelize"
import sequelize from "../config/database.js"

const Client = sequelize.define("Client",
    {
      id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true
        },

        name: {
            type: DataTypes.STRING(150),
            allowNull: false
        }, 
        address: {
            type: DataTypes.STRING(255),
            allowNull: false
        },

        phone: {
            type: DataTypes.STRING(30),
            allowNull: false
        },

        email: {
            type: DataTypes.STRING(150),
            allowNull: true,
            validate: {
                isEmail: true
            }
        },
        profession: {
            type: DataTypes.STRING(150),
            allowNull: true
        } ,

        subscription_started_at: {
            type: DataTypes.DATE,
            allowNull: true
        },

        subscription_expires_at: {
            type: DataTypes.DATE,
            allowNull: true
        },

        password: {
            type: DataTypes.STRING(255),
            allowNull: true
        },

        status: {
            type: DataTypes.ENUM("active", "inactive"),
            allowNull: false,
            defaultValue: "active"
        }
    },
    {
        tableName: "clients",
        timestamps: true 
    }
)
export default Client;
