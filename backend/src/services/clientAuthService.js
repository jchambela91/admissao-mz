import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { Client, ClientLoginCode } from "../models/index.js";
import recommendationService from "./recommendationService.js";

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

        const referral =
            typeof data.referral === "string"
                ? data.referral.trim()
                : "";

        if (referral) {

            try {

                await recommendationService.acceptInvite(
                    referral,
                    client
                );

            } catch (error) {

                console.error(
                    "Falha ao associar o convite de recomendação:",
                    error.message
                );
            }
        }

        return this.removePassword(client);
    }


    async login(identifier, password) {

        if (!identifier || !password) {
            throw new Error(
                "Indique o email ou o telemóvel e a password."
            );
        }

        const value = String(identifier).trim();
        let client = null;

        if (value.includes("@")) {
            client = await Client.findOne({
                where: { email: value.toLowerCase() }
            });
        } else {
            const digits = value.replace(/\D/g, "");
            const national = digits.startsWith("258")
                ? digits.slice(3)
                : digits.startsWith("0")
                    ? digits.slice(1)
                    : digits;

            if (/^8[2-7]\d{7}$/.test(national)) {
                const clients = await Client.findAll();
                client = clients.find((item) => {
                    const digits = String(item.phone || "").replace(/\D/g, "");
                    return digits === national || digits.endsWith(national);
                }) || null;
            }
        }

        if (!client) {
            throw new Error(
                "Email, telemóvel ou password incorretos."
            );
        }

        if (client.status !== "active") {

            // Cadastro à espera do código de confirmação?
            const pending = await ClientLoginCode.findOne({
                where: { client_id: client.id, consumed_at: null },
                order: [["id", "DESC"]]
            });

            if (pending) {
                throw new Error(
                    "Confirme o seu cadastro com o código enviado por email ou SMS."
                );
            }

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

        return this.issueToken(client);
    }


    issueToken(client) {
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

    async updateProfile(id, data) {
    const client = await Client.findByPk(id);

    if (!client) {
        throw new Error("Cliente não encontrado.");
        }

    const { name, address, phone, email, profession } = data;
    // Validar campos obrigatórios
    if (!name?.trim() || !address?.trim() || !phone?.trim() || !email?.trim()) {
        throw new Error(
            "Nome, morada, telefone e email são obrigatórios."
        );
    }

    const normalizedEmail = email.trim().toLowerCase();
    // Verificar se outro cliente já utiliza este email
    const existingClient = await Client.findOne({
        where: {
            email: normalizedEmail
        }
    });

    if (existingClient && Number(existingClient.id) !== Number(id)) {
        throw new Error(
            "Este email já está associado a outra conta."
        );
    }

    // Atualizar apenas os campos permitidos
    await client.update({
        name: name.trim(),
        address: address.trim(),
        phone: phone.trim(),
        email: normalizedEmail,
        profession: profession?.trim() || null
    });

    return this.removePassword(client);
}


    removePassword(client) {
        const data = client.toJSON();
        delete data.password;
        return data;
    }
}

export default new ClientAuthService();