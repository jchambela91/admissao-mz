import accountService from "../services/accountService.js";

class accountController{

    async store(req,res){
        try{
            const {name,balance} = req.body
            if (!name || balance === undefined){
               return res.status(400).json({message:"Deve constar o nome e saldo da conta"})
            }

            const account = await accountService.store({
                name,balance
            })
            return res.status(201).json({message:"Conta cadastrada com sucesso",account})
        }catch(error){
            console.error(error);
            return res.status(500).json({
                message: "Erro ao cadastrar conta."
            });
        }
    }

    async update(req,res){
        try{
            const {id} = req.params
            const account = await accountService.update(id,req.body)
            if(!account){res.status(400).json({message:"nenhuma conta encontrada"})}
            return res.status(200).json({message:"Conta actualizada com sucesso",account})
        }catch(error){
             console.error(error);
            return res.status(500).json({
                message: "Erro ao actualizar  conta."
            });
        }
    }

    async destroy(req,res){
        try{
            const{id} = req.params
            const account = await accountService.destroy(id)
            if(!account){res.status(400).json({message:"Nao foi encontrada a conta por remover"})}
            res.json({message:"Conta removido com sucesso",account})
        }catch(error){
            console.error(error)
        }
    }

    async index(req,res){
        try{
            const account = await accountService.index()
            return res.json(account)
        }catch(error){
            console.error(error);
            return res.status(500).json({
                message: "Erro ao actualizar  conta."
            });
        }
    }


}

export default new accountController()