import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const CourseSubject = sequelize.define(
    "CourseSubject",
    {
        id: {
            type: DataTypes.INTEGER,
            autoIncrement: true,
            primaryKey: true
        },

        course_id: {
            type: DataTypes.INTEGER,
            allowNull: false
        },

        subject_id: {
            type: DataTypes.INTEGER,
            allowNull: false
        },

        required: {
            type: DataTypes.BOOLEAN,
            allowNull: false,
            defaultValue: true
        }
    },
    {
        tableName: "course_subjects",
        timestamps: true,
        underscored: true
    }
);

export default CourseSubject;