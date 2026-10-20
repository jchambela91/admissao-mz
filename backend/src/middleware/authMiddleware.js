import jwt from "jsonwebtoken";


const authMiddleware = (req,res,next) => {
    const authHeader = req.headers.authorization;

    if (!authHeader){
        return res.status(401).json({message:"Token não fornecido."});
    }
    const parts = authHeader.split(" ");

    if (parts.length !== 2) {
        return res.status(401).json({message: "Token inválido."});
    }

    const [scheme,token] = parts;


    if (!/^Bearer$/i.test(scheme)){
        return res.status(401).json({message:"Formato do token inválido."
        });
    }


    try {
        const decoded =
            jwt.verify(
                token,
                process.env.JWT_SECRET
            );


        req.user = {
            id: decoded.id,
            role_id: decoded.role_id
        };


        return next();


    } catch (error) {
        return res.status(401).json({message:"Token inválido ou expirado."
        });

    }

};


export default authMiddleware;