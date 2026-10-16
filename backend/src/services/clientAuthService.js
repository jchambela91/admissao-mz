import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { Client } from "../models/index.js";

class ClientAuthService {

    async register(data){
        const {name,address,phone,email,profession,password} = data;

        if (!name || !address || !phone || !email || !password) {
            throw new Error(
                "Nome, morada, telefone, email e password são obrigatórios."
            );
        }

        const existingClient = await Client.findOne({
            where: { email }
        });

        if (existingClient) {
            throw new Error(
                "Já existe uma conta associada a este email."
            );
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const client = await Client.create({
            name,
            address,
            phone,
            email,
            profession: profession || null,
            password: hashedPassword,
            status: "active"
        });

        return this.removePassword(client);
    }


    async login(email, password) {

        if (!email || !password) {
            throw new Error(
                "Email e password são obrigatórios."
            );
        }

        const client = await Client.findOne({
            where: { email }
        });

        if (!client) {
            throw new Error(
                "Email ou password incorretos."
            );
        }

        if (client.status !== "active") {
            throw new Error(
                "A sua conta está desativada. Contacte o administrador."
            );
        }

        if (!client.password) {
            throw new Error(
                "Esta conta ainda não possui credenciais de acesso."
            );
        }

        const passwordValid = await bcrypt.compare(
            password,
            client.password
        );

        if (!passwordValid) {
            throw new Error(
                "Email ou password incorretos."
            );
        }

        const secret = process.env.JWT_SECRET;

        if (!secret) {
            throw new Error(
                "JWT_SECRET não configurado no ambiente."
            );
        }

        const token = jwt.sign(
            {
                id: client.id,
                type: "client"
            },
            secret,
            {
                expiresIn: "1d"
            }
        );

        return {
            token,
            client: this.removePassword(client)
        };
    }


    async findById(id) {

        const client = await Client.findByPk(id);

        if (!client) {
            return null;
        }

        return this.removePassword(client);
    }


    removePassword(client) {
        const data = client.toJSON();
        delete data.password;
        return data;
    }
}

export default new ClientAuthService();