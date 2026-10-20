import userService from "../services/userService.js";

class UserController {

    async create(req,res){
        try{

            const {name,email,password,role_id,status} = req.body;
            if (!name || !email || !password) {
                return res.status(400).json({
                    message:
                        "Nome, email e senha são obrigatórios."
                });
         }
    const photo = req.file ? req.file.filename : null;     
    const user = await userService.create({
        name,email,password,role_id,photo,
        status: status !== undefined ? status ==="true" 
        || status ==="1" || status===true : true
    })

    return res.status(201).json({
        message:"Usuario cadastrado com sucesso",user
    })
             
        }catch(error){
          return res.status(400).json({
                message: error.message
            });
        }
    }

    async index(req, res) {

        try {
            const users = await userService.findAll();
            return res.json(users);
        } catch (error){
            return res.status(500).json({
                message:"Erro ao listar usuários."
            });
        }
    }

   async update(req, res) {

        try {const { id } = req.params;
            const {name,email,password,role_id,status} = req.body;
            const photo = req.file ? req.file.filename : null;
            const user =  await userService.update(id,
                    {   name,
                        email,
                        password,
                        role_id,
                        photo,
                        status:
                            status !== undefined
                                ? (
                                    status === "true" ||
                                    status === "1" ||
                                    status === true
                                )
                                : undefined
                    }
                );


            if (!user) {
                return res.status(404).json({
                    message:
                        "Usuário não encontrado."
                });

            }


            return res.json({
                message:
                    "Usuário atualizado com sucesso.",
                user
            });


        } catch (error) {
            console.error(error);
            return res.status(400).json({
                message: error.message
            });

        }

    }



    async destroy(req, res) {
        try {
            const { id } = req.params;
            // Evitar usuário apagar a própria conta
            if (Number(req.user.id) === Number(id)
            ) { return res.status(400).json({
                    message:
                        "Você não pode apagar o usuário que está atualmente autenticado."
                });
            }


            const result = await userService.destroy(id);


            if (!result) {
                return res.status(404).json({
                    message:
                        "Usuário não encontrado."
                });
            }


            return res.json({
                message:
                    "Usuário apagado com sucesso."
            });


        } catch (error) {
            console.error(error);
            return res.status(500).json({
                message:
                    "Erro ao apagar usuário."
            });

        }

    }

}

export default new UserController()