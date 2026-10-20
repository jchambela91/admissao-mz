import clientService from "../services/clientService.js";

class ClientController {

    async create(req,res){
        try{
            const {name,address,phone,email,profession} = req.body;
         if(!name || !address || !phone){
            return res.status(400).json({
                message:"Nome,morada contacto sao obrigatorios"
            })
         } 
         
         const client = await clientService.create({
            name,address,phone,email,profession
         });
         return res.status(201).json({
            message:"Cliente cadastrado com sucesso",client
         })
        }catch(error){
            console.error(error);
            return res.status(500).json({
                message: "Erro ao cadastrar cliente."
            });
        }
    }


    async index(req,res){
        try{
    const clients = await clientService.findAll()
     return res.json(clients)
        }catch(error){
        console.error(error);

            return res.status(500).json({
                message: "Erro ao listar clientes."
            });
        }
    }

    async update(req,res){
        try{
            const {id} = req.params
            const client = await clientService.update(id,req.body)
            if(!client){
                return res.status(404).json({
                    message: "Cliente não encontrado."
                });
            }
             return res.json({
                message: "Cliente atualizado com sucesso.",
                client
            });

        }catch(error){
             return res.status(500).json({
                message: "Erro ao atualizar cliente."
            });
        }
    }

    async destroy(req,res){
        try{
            const {id} = req.params;
            const result = await clientService.destroy(id)
              
            if (!result){
                return res.status(404).json({
                    message: "Cliente não encontrado."
                });
            }
            return res.json({
                message: "Cliente removido com sucesso."
            });
        }catch(error){
 return res.status(500).json({
                message: "Erro ao remover cliente."
            });
        }
    }
}
export default new ClientController()