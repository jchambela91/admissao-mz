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


        const {
            options,
            answer,
            answer_text,
            ...questionData
        } = data;


        const letter =
            answer === undefined ||
            answer === null
                ? null
                : String(answer)
                    .trim()
                    .toUpperCase();


        if (
            letter &&
            !question.options.some(
                option =>
                    String(option.option_letter)
                        .toUpperCase() === letter
            )
        ) {

            throw new Error(
                `A alternativa "${letter}" não existe nesta questão`
            );

        }


        // O número da questão é o identificador do gabarito e
        // do exame publicado; não pode repetir-se no exame.
        if (
            questionData.question_number !== undefined &&
            questionData.question_number !== null &&
            String(questionData.question_number).trim() !== ""
        ) {

            const number = Number(
                questionData.question_number
            );


            if (!Number.isInteger(number) || number < 1) {

                throw new Error(
                    "O número da questão deve ser um inteiro positivo"
                );

            }


            questionData.question_number = number;


            const duplicated =
                await ExtractedQuestion.findOne({
                    where: {
                        exam_id: question.exam_id,
                        question_number: number
                    }
                });


            if (duplicated && duplicated.id !== question.id) {

                throw new Error(
                    `Já existe a questão nº ${number} neste exame`
                );

            }

        }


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
                                null,                            is_correct:
                                option.is_correct ??
                                null
                        })
                    )

                );

        } else if (letter) {

            const answerText =
                answer_text === undefined ||
                answer_text === null
                    ? null
                    : String(answer_text).trim();


            for (const option of question.options) {

                const isCorrect =
                    String(option.option_letter)
                        .toUpperCase() === letter;


                const changes = {
                    is_correct: isCorrect
                };


                // O texto da resposta é o texto da alternativa
                // correta; as restantes alternativas ficam intactas.
                if (isCorrect && answerText !== null) {

                    changes.option_text = answerText;

                }


                await option.update(
                    changes
                );

            }

        }


        await this.syncApprovedQuestion(
            question
        );


        return await this.findById(
            id
        );

    }


    // ==================================================
    // MANTER A QUESTÃO OFICIAL EM SINCRONIA
    // Questões aprovadas vivem também em questions,
    // question_options e exam_questions. Sem esta cópia,
    // editar o enunciado ou o gabarito não chegaria ao
    // exame que o aluno responde.
    // ==================================================

    async syncApprovedQuestion(question) {

        if (
            !question ||
            question.status !== "approved" ||
            !question.approved_question_id
        ) {

            return;

        }


        const fresh =
            await this.findById(
                question.id
            );


        await Question.update(
            {
                statement:
                    fresh.statement
            },
            {
                where: {
                    id: fresh.approved_question_id
                }
            }
        );


        const officialOptions =
            await QuestionOption.findAll({
                where: {
                    question_id:
                        fresh.approved_question_id
                }
            });


        for (const option of officialOptions) {

            const extracted =
                (fresh.options || []).find(
                    item =>
                        String(item.option_letter)
                            .toUpperCase() ===
                        String(option.option_letter)
                            .toUpperCase()
                );


            if (!extracted) continue;


            await option.update({
                is_correct:
                    extracted.is_correct === true,

                option_text:
                    extracted.option_text,

                image:
                    extracted.image || null
            });

        }


        if (fresh.question_number) {

            await ExamQuestion.update(
                {
                    question_number:
                        fresh.question_number
                },
                {
                    where: {
                        exam_id: fresh.exam_id,

                        question_id:
                            fresh.approved_question_id
                    }
                }
            );

        }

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