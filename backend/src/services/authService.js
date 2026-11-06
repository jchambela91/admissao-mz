import bcrypt from "bcryptjs";
import crypto from "crypto";
import jwt from "jsonwebtoken"
import { User,Role } from "../models/index.js";
import adminSessionService from "./adminSessionService.js";

class AuthService {
    async login(email,password, meta = {}){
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

       /*
        * Cada login cria um registo em admin_sessions com o `jti`
        * do token. É este registo que permite terminar a sessão no
        * servidor (logout / inatividade) em vez de confiar apenas
        * na expiração do JWT.
        */
       const tokenId = crypto.randomUUID();

       const token = jwt.sign(
        {
            id:user.id,
            role_id:user.role_id,
            jti: tokenId
        },
        process.env.JWT_SECRET,{
            // O JWT nunca dura mais do que a sessão em base de dados.
            expiresIn: Math.floor(
                adminSessionService.maxMs() / 1000
            )
        }
       );

       await adminSessionService.create(user.id, {
        tokenId,
        ip: meta.ip,
        userAgent: meta.userAgent
       });

       // Limpeza oportunista (não bloqueia o login).
       adminSessionService.purgeOld();

       const userData = user.toJSON();
       delete userData.password;
       return{
        user:userData,token
       }

    }

    async logout(tokenId) {
        await adminSessionService.revoke(tokenId);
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