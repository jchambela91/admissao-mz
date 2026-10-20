import AuthService from "../services/authService.js";

class AuthController {
    async login(req,res){
        try{
           const {email,password}=req.body;
           if(!email || !password){
            return res.status(400).json({message:"informe o email e senha"})
           } 
 const result = await AuthService.login(email,password)
 return res.json({message: "Login realizado com sucesso.",
                ...result
            });
        }catch(error){
           return res.status(401).json({message:
                    error.message
            }); 
        }
    }

      async me(req, res){
        try {
            const user = await AuthService.me(req.user.id);
            return res.json({success: true,user});

        } catch (error){
            return res
                .status(404)
                .json({
                    success: false,
                    message: error.message
                });
        }
    }
}

export default new AuthController()