import { User,Role } from "../models/index.js";
import bcrypt from "bcryptjs"

class UserService{

    async create(data){
        const userExists = await User.findOne({
            where:{
                email: data.email
            }
        })

        if(userExists){
            throw new Error("Este emails ja encontrase cadastrado")
        }

  const hashedPassword = await bcrypt.hash(
    data.password,10
  )


        const user = await User.create({
            name:data.name,
            email:data.email,
            password:hashedPassword,
            role_id:data.role_id,
            photo: data.photo || null,
            status: data.status ?? true
        })
         const userJSON = user.toJSON()
         delete userJSON.password;
         return userJSON;
    }

    async findById(id){
        return User.findByPk(id),{
            attributes:{
                exclude:["password"]
            }
        }
    }

    async findAll(){
        return User.findAll({
            attributes:{
                exclude:["[password"]
            },
           include: [
        {
            model: Role,
            as: "role",
            attributes: ["id", "name"]
        }
    ],
            order:[
                ["id","DESC"]
            ]
        })
    }

    async update(id,data){
        const user = await User.findByPk(id)
        if(!user){return null}
        
        if(data.email && data.email !==user.email){
            const emailExists = await User.findOne({
                where:{
                    email: data.email
                }
            })
          
            if(emailExists){
                throw new Error(
                    "Este email já está sendo utilizado."
                );
            }  
        }

         const updateData = {
            name: data.name ?? user.name,
            email: data.email ?? user.email,
            role_id: data.role_id,
            status:
                data.status !== undefined
                    ? data.status
                    : user.status
        };


       if (data.photo) {
            updateData.photo = data.photo;
        }

        if (data.password){
            updateData.password = await bcrypt.hash(data.password,10);
        }


        await user.update(updateData);
        const userJSON = user.toJSON();
        delete userJSON.password;
        return userJSON;
       
    }

    async destroy(id){
          const user = await User.findByPk(id)
        if(!user){return null}
        await user.destroy()
        return true
    }

}

export default new UserService()