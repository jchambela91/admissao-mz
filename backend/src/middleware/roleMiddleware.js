const roleMiddleware = (...allowedRoles) => {

    return (req, res, next) => {

        console.log("=================================");
        console.log("REQ.USER:", req.user);
        console.log("ROLE_ID:", req.user?.role_id);
        console.log("ROLES PERMITIDOS:", allowedRoles);
        console.log("=================================");

        if (!req.user) {

            return res.status(401).json({
                success: false,
                message: "Utilizador não autenticado"
            });

        }


        const userRole = Number(
            req.user.role_id
        );


        const allowed = allowedRoles
            .map(Number)
            .includes(userRole);


        if (!allowed) {

            return res.status(403).json({
                success: false,
                message: "Sem permissão para acessar esta rota"
            });

        }


        next();

    };

};


export default roleMiddleware;