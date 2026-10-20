import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken"
import { User,Role } from "../models/index.js";

class AuthService {
    async login(email,password){
        const user = await User.findOne({
            where:{
                email
            },
              include: [
        {
            model: Role,
            as: "role",
            attributes: ["id", "name"]
        }
    ]
        });

        if(!user){
            throw new Error("Email ou senha invalidos")
        }

        const passwordValid = await bcrypt.compare(
            password,user.password
        );

       if(!passwordValid){
        throw new Error("Email ou senha invalidos")
       }

       const token = jwt.sign(
        {
            id:user.id,
            role_id:user.role_id
        },
        process.env.JWT_SECRET,{
            expiresIn:
            process.env.JWT_EXPIRES || "1d"
        }
       );

       const userData = user.toJSON();
       delete userData.password;
       return{
        user:userData,token
       }

    }

      async me(userId) {
        const user = await User.findByPk(
            userId,
            {
                attributes: {
                    exclude: ["password"]
                },

                include: [
                    {
                        model: Role,
                        as: "role",
                        attributes: [
                            "id",
                            "name"
                        ]
                    }
                ]
            }
        );

        if (!user) {
            throw new Error(
                "Utilizador não encontrado"
            );
        }

        return user;
    }
}

export default new AuthService()