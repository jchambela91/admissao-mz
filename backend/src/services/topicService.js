import {Topic,Subject} from "../models/index.js";


class TopicService {
    async create(data){
        const subject = await Subject.findByPk(
                data.subject_id
            );

        if (!subject){
            throw new Error(
                "Disciplina não encontrada"
            );
        }


        const exists =
            await Topic.findOne({
                where: {
                    subject_id:
                        data.subject_id,

                    slug:
                        data.slug
                }
            });


        if (exists) {
            throw new Error(
                "Este tópico já existe nesta disciplina"
            );
        }


        return await Topic.create(
            data
        );
    }


    async findAll() {

        return await Topic.findAll({

            include: [
                {
                    model: Subject,
                    as: "subject",
                    attributes: [
                        "id",
                        "name",
                        "slug"
                    ]
                }
            ],

            order: [
                ["name", "ASC"]
            ]

        });

    }


    async findById(id) {

        const topic =
            await Topic.findByPk(
                id,
                {
                    include: [
                        {
                            model: Subject,
                            as: "subject"
                        }
                    ]
                }
            );


        if (!topic) {
            throw new Error(
                "Tópico não encontrado"
            );
        }


        return topic;
    }


    async findBySubject(subjectId) {

        const subject =
            await Subject.findByPk(
                subjectId
            );

        if (!subject) {
            throw new Error(
                "Disciplina não encontrada"
            );
        }


        return await Topic.findAll({

            where: {
                subject_id:
                    subjectId
            },

            order: [
                ["name", "ASC"]
            ]

        });

    }


    async update(id, data) {

        const topic =
            await this.findById(id);


        if (data.subject_id) {

            const subject =
                await Subject.findByPk(
                    data.subject_id
                );

            if (!subject) {
                throw new Error(
                    "Disciplina não encontrada"
                );
            }

        }


        await topic.update(
            data
        );


        return await this.findById(
            id
        );
    }


    async delete(id) {
        const topic =
            await this.findById(id);


        await topic.destroy();


        return {
            message:
                "Tópico eliminado com sucesso"
        };
    }

}


export default new TopicService();