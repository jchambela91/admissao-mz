import bcrypt from "bcryptjs";
import { Client } from "../models/index.js";

class ClienteService {

    async create(data) {

        const {name,address,phone,email,profession} = data;

        const client = await Client.create({
            name,
            address,
            phone,
            email,
            profession,
            status: "active"
        });

        return this.removePassword(client);
    }


    async findAll() {
        const clients = await Client.findAll({
            order: [["id", "DESC"]]
        });

        return clients.map(client =>
            this.removePassword(client)
        );
    }


    async findById(id) {
        const client = await Client.findByPk(id);
        if (!client) {
            return null;
        }

        return this.removePassword(client);
    }


    async update(id, data) {
        const client = await Client.findByPk(id);
        if (!client) {
            return null;
        }

        const allowedData = {
            name: data.name,
            address: data.address,
            phone: data.phone,
            email: data.email,
            profession: data.profession
        };

        // Permitir alteração de status pelo Admin
        if (
            data.status === "active" ||
            data.status === "inactive"
        ) {
            allowedData.status = data.status;
        }

        // Se futuramente o Admin precisar
        // alterar a password, ela será criptografada.
        if (
            data.password &&
            data.password.trim() !== ""
        ) {
            allowedData.password = await bcrypt.hash(
                data.password,
                10
            );
        }

        await client.update(allowedData);

        return this.removePassword(client);
    }


    async destroy(id) {

        const client = await Client.findByPk(id);

        if (!client) {
            return null;
        }

        await client.destroy();

        return true;
    }


    removePassword(client) {
        const data = client.toJSON();
        delete data.password;
        return data;
    }
}

export default new ClienteService();