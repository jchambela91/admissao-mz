import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const Course = sequelize.define(
    "Course",
    {
        id: {
            type: DataTypes.INTEGER,
            autoIncrement: true,
            primaryKey: true
        },

        university_id: {
            type: DataTypes.INTEGER,
            allowNull: false
        },

        faculty_id: {
            type: DataTypes.INTEGER,
            allowNull: true
        },

        name: {
            type: DataTypes.STRING(150),
            allowNull: false
        },

        short_name: {
            type: DataTypes.STRING(50),
            allowNull: true
        },

        slug: {
            type: DataTypes.STRING(180),
            allowNull: false
        },

        description: {
            type: DataTypes.TEXT,
            allowNull: true
        },

        status: {
            type: DataTypes.BOOLEAN,
            allowNull: false,
            defaultValue: true
        }
    },
    {
        tableName: "courses",
        timestamps: true,
        underscored: true
    }
);

export default Course;