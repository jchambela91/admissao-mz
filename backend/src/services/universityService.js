import { University } from "../models/index.js";

class UniversityService {

    async create(data) {
        const exists = await University.findOne({
            where: {
                slug: data.slug
            }
        });

        if (exists) {
            throw new Error(
                "Já existe uma universidade com este slug"
            );
        }
        return await University.create(data);
    }


    async findAll() {
        return await University.findAll({
            order: [
                ["name", "ASC"]
            ]
        });

    }


    async findById(id){
        const university =
            await University.findByPk(id);

        if (!university) {
            throw new Error(
                "Universidade não encontrada"
            );
        }

        return university;
    }


    async update(id, data){
        const university = await this.findById(id);
        await university.update(data);
        return university;
    }


    async delete(id){
        const university = await this.findById(id);
        await university.destroy();
        return {
            message:
                "Universidade removida com sucesso"
        };
    }

}

export default new UniversityService();