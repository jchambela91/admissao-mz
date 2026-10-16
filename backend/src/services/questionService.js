import sequelize from "../config/database.js";

import {Question,QuestionOption,Topic,Subject} from "../models/index.js";


class QuestionService {
      async create(data) {

        const transaction = await sequelize.transaction();

        try {
         const {topic_id,statement,type,difficulty,explanation,image,marks,status,options} = data;
            
            const topic = await Topic.findByPk(topic_id);
            if (!topic){
                throw new Error(
                    "Tópico não encontrado"
                );
            }

            if(!Array.isArray(options) || options.length < 2
            ) {
                throw new Error(
                    "A questão deve possuir pelo menos duas alternativas"
                );
            }


            // Deve existir apenas uma resposta correta

            const correctOptions =
                options.filter(
                    option =>
                        option.is_correct === true
                );


            if (correctOptions.length !== 1) {
                throw new Error(
                    "A questão deve possuir exatamente uma alternativa correta"
                );

            }


            // Criar questão

            const question = await Question.create(
                    {
                        topic_id,
                        statement,
                        type:
                            type ||
                            "multiple_choice",

                        difficulty:
                            difficulty ||
                            "medium",

                        explanation,
                        image,

                        marks:
                            marks || 1,

                        status:
                            status ?? true
                    },
                    {
                        transaction
                    }
                );


            // Criar alternativas

            const optionData =
                options.map(
                    (option, index) => ({

                        question_id:
                            question.id,

                        option_letter:
                            option.option_letter ||
                            String.fromCharCode(
                                65 + index
                            ),

                        option_text:
                            option.option_text,

                        image:
                            option.image || null,

                        is_correct:
                            option.is_correct === true

                    })
                );


            await QuestionOption.bulkCreate(
                optionData,
                {
                    transaction
                }
            );


            await transaction.commit();


            return await this.findById(
                question.id,
                true
            );


        } catch (error) {

            await transaction.rollback();

            throw error;

        }

    }


    // ==================================================
    // LIST
    // ==================================================

    async findAll() {
        return await Question.findAll({
            include: [
                {
                    model: Topic,
                    as: "topic",

                    include: [
                        {
                            model: Subject,
                            as: "subject",

                            attributes: [
                                "id",
                                "name"
                            ]
                        }
                    ]
                },

                {
                    model: QuestionOption,
                    as: "options",

                    // IMPORTANTE:
                    // não revelar resposta correta
                    attributes: [
                        "id",
                        "option_letter",
                        "option_text",
                        "image"
                    ]
                }
            ],

            order: [
                ["id", "DESC"]
            ]

        });

    }


    // ==================================================
    // FIND BY ID
    // ==================================================

    async findById(
        id,
        showAnswer = false
    ) {

        const optionAttributes =
            showAnswer
                ? [
                    "id",
                    "option_letter",
                    "option_text",
                    "image",
                    "is_correct"
                ]
                : [
                    "id",
                    "option_letter",
                    "option_text",
                    "image"
                ];


        const question =
            await Question.findByPk(
                id,
                {
                    include: [
                        {
                            model: Topic,
                            as: "topic",

                            include: [
                                {
                                    model: Subject,
                                    as: "subject",

                                    attributes: [
                                        "id",
                                        "name"
                                    ]
                                }
                            ]
                        },

                        {
                            model: QuestionOption,
                            as: "options",
                            attributes:
                                optionAttributes
                        }
                    ]
                }
            );


        if (!question) {

            throw new Error(
                "Questão não encontrada"
            );

        }


        return question;

    }


    // ==================================================
    // QUESTIONS BY TOPIC
    // ==================================================

    async findByTopic(topicId) {

        return await Question.findAll({

            where: {
                topic_id:
                    topicId,

                status: true
            },

            include: [
                {
                    model: QuestionOption,
                    as: "options",

                    attributes: [
                        "id",
                        "option_letter",
                        "option_text",
                        "image"
                    ]
                }
            ],

            order: [
                ["id", "ASC"]
            ]

        });

    }


    // ==================================================
    // UPDATE
    // ==================================================

    async update(id, data) {

        const transaction =
            await sequelize.transaction();

        try {

            const question =
                await Question.findByPk(
                    id,
                    {
                        transaction
                    }
                );


            if (!question) {

                throw new Error(
                    "Questão não encontrada"
                );

            }


            if (data.topic_id) {

                const topic =
                    await Topic.findByPk(
                        data.topic_id,
                        {
                            transaction
                        }
                    );


                if (!topic) {

                    throw new Error(
                        "Tópico não encontrado"
                    );

                }

            }


            const {
                options,
                ...questionData
            } = data;


            await question.update(
                questionData,
                {
                    transaction
                }
            );


            // Se foram enviadas novas alternativas,
            // substituímos as antigas.

            if (Array.isArray(options)) {

                if (options.length < 2) {

                    throw new Error(
                        "A questão deve possuir pelo menos duas alternativas"
                    );

                }


                const correctOptions =
                    options.filter(
                        option =>
                            option.is_correct === true
                    );


                if (
                    correctOptions.length !== 1
                ) {

                    throw new Error(
                        "A questão deve possuir exatamente uma alternativa correta"
                    );

                }


                await QuestionOption.destroy({
                    where: {
                        question_id: id
                    },

                    transaction
                });


                const optionData =
                    options.map(
                        (option, index) => ({

                            question_id: id,

                            option_letter:
                                option.option_letter ||
                                String.fromCharCode(
                                    65 + index
                                ),

                            option_text:
                                option.option_text,

                            image:
                                option.image || null,

                            is_correct:
                                option.is_correct === true

                        })
                    );


                await QuestionOption.bulkCreate(
                    optionData,
                    {
                        transaction
                    }
                );

            }


            await transaction.commit();


            return await this.findById(
                id,
                true
            );


        } catch (error) {

            await transaction.rollback();

            throw error;

        }

    }


    // ==================================================
    // DELETE
    // ==================================================

    async delete(id) {

        const question =
            await Question.findByPk(
                id
            );


        if (!question) {

            throw new Error(
                "Questão não encontrada"
            );

        }


        await question.destroy();


        return {
            message:
                "Questão eliminada com sucesso"
        };

    }

}


export default new QuestionService();