import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const User = sequelize.define("User",{
    id:{
        type:DataTypes.INTEGER,
        primaryKey:true,
        autoIncrement:true
    },
    name:{
        type:DataTypes.STRING(150),
        allowNull:false
    },

    email:{
        type:DataTypes.STRING(150),
        allowNull:false,
        unique:true,
        validate:{
            isEmail:true
        }
    },

    password:{
        type:DataTypes.STRING(255),
        allowNull:false
    },

    role_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 2,
},

    photo:{
        type:DataTypes.STRING(255),
        allowNull:true
    },
   status:{
    type:DataTypes.BOOLEAN,
    defaultValue:true
   }
},

{
    tableName:"users",
    timestamps:true
}

)

export default User;