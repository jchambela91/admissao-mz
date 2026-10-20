import dotenv from "dotenv";
dotenv.config();

import app from "./app.js";
import sequelize from "./config/database.js";


/*
 * PORT=0 (ou não numérico) ligaria a um porto aleatório
 * e deixaria o frontend sem backend — cai sempre no 3000.
 */
const envPort = Number(process.env.PORT);

const PORT =
    Number.isInteger(envPort) && envPort > 0
        ? envPort
        : 3000;

const startServer = async () => {
    try {
        await sequelize.authenticate();
        console.log(
            "✅ Banco conectado com sucesso."
        );
       
        app.listen(PORT,() =>{
                console.log(
                    `🚀 Servidor rodando na porta ${PORT}`
                );
            }
        );
    } catch (error){
        console.error(
            "❌ Erro ao iniciar servidor:",
            error
        );

    }

};


startServer();