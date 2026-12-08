import { ContactMessage } from "../models/index.js";
import emailService from "./emailService.js";


class ContactService {

    // ==================================================
    // CRIAR (formulário público)
    // ==================================================

    async create({ name, email, subject, message }) {

        const cleanName = (name || "").trim();
        const cleanEmail = (email || "").trim();
        const cleanSubject = (subject || "").trim();
        const cleanMessage = (message || "").trim();


        if (!cleanName) {
            throw new Error("O nome é obrigatório");
        }

        if (!cleanEmail) {
            throw new Error("O email é obrigatório");
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
            throw new Error("O email indicado não é válido");
        }

        if (cleanMessage.length < 10) {
            throw new Error(
                "A mensagem deve ter pelo menos 10 caracteres"
            );
        }

        if (cleanMessage.length > 3000) {
            throw new Error(
                "A mensagem não pode exceder 3000 caracteres"
            );
        }


        const contact = await ContactMessage.create({
            name: cleanName,
            email: cleanEmail,

            subject:
                cleanSubject || "Contacto pelo website",

            message: cleanMessage
        });


        // A mensagem já está guardada para o painel; se o email
        // falhar o visitante não deve ver um erro.
        try {

            await emailService.sendContactMessage({
                name: cleanName,
                email: cleanEmail,
                subject: contact.subject,
                message: cleanMessage
            });

        } catch (error) {

            console.error(
                `[CONTACTO] mensagem #${contact.id} guardada, mas o email falhou: ${error.message}`
            );
        }


        return contact;

    }


    // ==================================================
    // LISTAR (admin)
    // ==================================================

    async findAll() {
        return await ContactMessage.findAll({
            order: [
                ["id", "DESC"]
            ]
        });

    }


    // ==================================================
    // MARCAR COMO LIDA (admin)
    // ==================================================

    async markRead(id) {
        const contact = await ContactMessage.findByPk(id);
        if (!contact) {
            throw new Error("Mensagem não encontrada");
        }

        if (contact.status !== "read") {
            await contact.update({
                status: "read"
            });
         }
        return contact;
    }


    // ==================================================
    // REMOVER (admin)
    // ==================================================

    async remove(id) {
        const contact = await ContactMessage.findByPk(id);

        if (!contact) {
            throw new Error("Mensagem não encontrada");
        }
        await contact.destroy();
        return true;

    }

}


export default new ContactService();
