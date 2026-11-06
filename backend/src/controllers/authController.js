import AuthService from "../services/authService.js";

class AuthController {
    async login(req,res){
        try{
           const {email,password}=req.body;
           if(!email || !password){
            return res.status(400).json({message:"informe o email e senha"})
           } 
 const result = await AuthService.login(
                email,
                password,
                {
                    ip: req.ip,
                    userAgent: req.headers["user-agent"]
                }
            )
 return res.json({message: "Login realizado com sucesso.",
                ...result
            });
        }catch(error){
           /*
            * Credenciais erradas são 401. Uma falha interna (por exemplo
            * a base de dados a recusar a criação da sessão) não deve ser
            * mascarada como "password errada".
            */
           const isCredentialError =
                /email ou senha/i.test(error.message || "");

           return res.status(
                isCredentialError ? 401 : 500
           ).json({message:
                    isCredentialError
                        ? error.message
                        : "Não foi possível iniciar a sessão. Tente novamente."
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

    /**
     * Logout real: revoga a sessão em base de dados. É idempotente,
     * por isso repetir o pedido não é erro.
     */
    async logout(req, res) {
        try {
            await AuthService.logout(req.user.jti);
            return res.json({
                success: true,
                message: "Sessão terminada."
            });
        } catch (error) {
            return res.status(500).json({
                success: false,
                message: "Não foi possível terminar a sessão."
            });
        }
    }
}

export default new AuthController()