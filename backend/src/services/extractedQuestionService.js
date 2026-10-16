import sequelize from "../config/database.js";

import {
    ExtractedQuestion,
    ExtractedQuestionOption,
    Question,
    QuestionOption,
    ExamQuestion,
    Exam,
    Topic
} from "../models/index.js";


class ExtractedQuestionService {

    async findById(id) {
        const question =
            await ExtractedQuestion.findByPk(
                id,
                {
                    include: [
                        {
                            model:
                                ExtractedQuestionOption,

                            as:
                                "options"
                        },

                        {
                            model:
                                Topic,

                            as:
                                "topic"
                        }
                    ]
                }
            );


        if (!question) {

            throw new Error(
                "Questão extraída não encontrada"
            );

        }


        return question;

    }


    // ==================================================
    // EDIT BEFORE APPROVAL
    // ==================================================

    async update(id, data) {

        const question =
            await this.findById(id);


        if (
            question.status ===
            "approved"
        ) {

            throw new Error(
                "Esta questão já foi aprovada"
            );

        }


        const {
            options,
            ...questionData
        } = data;


        await question.update(
            questionData
        );


        if (Array.isArray(options)){
            await ExtractedQuestionOption
                .destroy({
                    where: {
                        extracted_question_id:
                            question.id
                    }
                });


            await ExtractedQuestionOption
                .bulkCreate(

                    options.map(
                        option => ({

                            extracted_question_id:
                                question.id,

                            option_letter:
                                option.option_letter,

                            option_text:
                                option.option_text,

                            image:
                                option.image ||
                                null,

                            is_correct:
                                option.is_correct ??
                                null

                        })
                    )

                );

        }


        return await this.findById(
            id
        );

    }


    // ==================================================
    // REJECT
    // ==================================================

 async reject(id) {

    const transaction =
        await sequelize.transaction();

    try {

        const question =
            await ExtractedQuestion.findByPk(
                id,
                {
                    transaction
                }
            );


        if (!question) {

            throw new Error(
                "Questão extraída não encontrada"
            );

        }


        if (
            question.status ===
            "approved"
        ) {

            throw new Error(
                "Questão já aprovada"
            );

        }


        await question.update(
            {
                status:
                    "rejected"
            },
            {
                transaction
            }
        );


        const pendingQuestions = await ExtractedQuestion.count({
                where: {
                    exam_id: question.exam_id,
                    status: "pending"
                },

                transaction

            });


        if (pendingQuestions === 0) {

            await Exam.update(
                {
                    status:
                        "review"
                },
                {
                    where: {
                        id:
                            question.exam_id
                    },

                    transaction
                }
            );

        }


        await transaction.commit();
        return await this.findById(
            id
        );


    } catch (error){
        await transaction.rollback();
        throw error;

    }

}


    // ==================================================
    // APPROVE
    // ==================================================

async approve(id) {

    const transaction = await sequelize.transaction();

    try {

        // =====================================================
        // 1. BUSCAR QUESTÃO EXTRAÍDA + ALTERNATIVAS
        // =====================================================

        const extracted = await ExtractedQuestion.findByPk(
            id,
            {
                include: [
                    {
                        model: ExtractedQuestionOption,
                        as: "options"
                    }
                ],
                transaction
            }
        );


        if (!extracted) {
            throw new Error(
                "Questão extraída não encontrada"
            );
        }


        // =====================================================
        // 2. VERIFICAR SE JÁ FOI APROVADA
        // =====================================================

        if (extracted.status === "approved") {

            throw new Error(
                "Esta questão já foi aprovada"
            );

        }


        if (extracted.status === "rejected") {

            throw new Error(
                "Esta questão foi rejeitada. Altere o estado antes de aprovar."
            );

        }


        // =====================================================
        // 3. TÓPICO É OBRIGATÓRIO
        // =====================================================

        if (!extracted.topic_id) {

            throw new Error(
                "Selecione o tópico da questão antes de aprovar"
            );

        }


        // =====================================================
        // 4. VALIDAR ALTERNATIVAS
        // =====================================================

        if (
            !extracted.options ||
            extracted.options.length < 2
        ) {

            throw new Error(
                "A questão deve possuir pelo menos duas alternativas"
            );

        }


        // =====================================================
        // 5. DEVE EXISTIR EXATAMENTE UMA RESPOSTA CORRETA
        // =====================================================

        const correctOptions =
            extracted.options.filter(
                option =>
                    option.is_correct === true
            );


        if (correctOptions.length === 0) {

            throw new Error(
                "Defina a alternativa correta antes de aprovar a questão"
            );

        }


        if (correctOptions.length > 1) {

            throw new Error(
                "A questão deve possuir apenas uma alternativa correta"
            );

        }


        // =====================================================
        // 6. VERIFICAR EXAME
        // =====================================================

        const exam = await Exam.findByPk(
            extracted.exam_id,
            {
                transaction
            }
        );


        if (!exam) {

            throw new Error(
                "Exame associado à questão não encontrado"
            );

        }


        // =====================================================
        // 7. DEFINIR NÚMERO DA QUESTÃO NO EXAME
        // =====================================================

        let questionNumber;


        if (extracted.question_number) {

            // IA encontrou o número no documento.
            questionNumber =
                extracted.question_number;


            // Verificar se o número já está ocupado.
            const numberExists =
                await ExamQuestion.findOne({

                    where: {
                        exam_id:
                            extracted.exam_id,

                        question_number:
                            questionNumber
                    },

                    transaction

                });


            if (numberExists) {

                throw new Error(
                    `Já existe a questão nº ${questionNumber} neste exame. ` +
                    `Verifique a numeração extraída antes de aprovar.`
                );

            }

        } else {

            // IA não conseguiu identificar o número.
            // Nesse caso buscamos a última questão aprovada.

            const lastExamQuestion =
                await ExamQuestion.findOne({

                    where: {
                        exam_id:
                            extracted.exam_id
                    },

                    order: [
                        [
                            "question_number",
                            "DESC"
                        ]
                    ],

                    transaction

                });


            questionNumber =
                lastExamQuestion
                    ? Number(
                        lastExamQuestion.question_number
                    ) + 1
                    : 1;

        }


        // =====================================================
        // 8. CRIAR QUESTÃO OFICIAL
        // =====================================================

        const question =
            await Question.create(
                {
                    topic_id:
                        extracted.topic_id,

                    statement:
                        extracted.statement,

                    type:
                        "multiple_choice",

                    difficulty:
                        extracted.difficulty ||
                        "medium",

                    explanation:
                        extracted.explanation ||
                        null,

                    image:
                        extracted.image ||
                        null,

                    marks:
                        1,

                    status:
                        true
                },
                {
                    transaction
                }
            );


        // =====================================================
        // 9. CRIAR ALTERNATIVAS OFICIAIS
        // =====================================================

        const options =
            extracted.options.map(
                option => ({

                    question_id:
                        question.id,

                    option_letter:
                        option.option_letter,

                    option_text:
                        option.option_text,

                    image:
                        option.image ||
                        null,

                    is_correct:
                        option.is_correct === true

                })
            );


        await QuestionOption.bulkCreate(
            options,
            {
                transaction
            }
        );


        // =====================================================
        // 10. LIGAR QUESTÃO AO EXAME
        // =====================================================

        await ExamQuestion.create(
            {
                exam_id:
                    extracted.exam_id,

                question_id:
                    question.id,

                question_number:
                    questionNumber,

                marks:
                    question.marks || 1
            },
            {
                transaction
            }
        );


        // =====================================================
        // 11. MARCAR EXTRAÇÃO COMO APROVADA
        // =====================================================

        await extracted.update(
            {
                status:
                    "approved",

                approved_question_id:
                    question.id
            },
            {
                transaction
            }
        );


        // =====================================================
        // 12. RECALCULAR TOTAIS DO EXAME
        // =====================================================

        const examQuestions =
            await ExamQuestion.findAll({

                where: {
                    exam_id:
                        extracted.exam_id
                },

                transaction

            });


        const totalQuestions =
            examQuestions.length;


        const totalMarks =
            examQuestions.reduce(
                (
                    total,
                    item
                ) => {

                    return (
                        total +
                        Number(item.marks)
                    );

                },
                0
            );


        await exam.update(
            {
                total_questions:
                    totalQuestions,

                total_marks:
                    totalMarks
            },
            {
                transaction
            }
        );


        // =====================================================
        // 13. VERIFICAR QUESTÕES PENDENTES
        // =====================================================

        const pendingQuestions =
            await ExtractedQuestion.count({

                where: {
                    exam_id:
                        extracted.exam_id,

                    status:
                        "pending"
                },

                transaction

            });


        // Se todas as questões já foram revistas,
        // o exame fica pronto para a etapa final de revisão.

        if (pendingQuestions === 0) {

            await exam.update(
                {
                    status: "review"
                },
                {
                    transaction
                }
            );

        }


        // =====================================================
        // 14. COMMIT
        // =====================================================

        await transaction.commit();


        // =====================================================
        // 15. RETORNAR QUESTÃO COMPLETA
        // =====================================================

        return await Question.findByPk(
            question.id,
            {
                include: [
                    {
                        model:
                            QuestionOption,

                        as:
                            "options"
                    },

                    {
                        model:
                            Topic,

                        as:
                            "topic"
                    }
                ]
            }
        );


    } catch (error) {

        // =====================================================
        // QUALQUER ERRO DESFAZ TUDO
        // =====================================================

        await transaction.rollback();

        throw error;

    }

}

}


export default new ExtractedQuestionService();