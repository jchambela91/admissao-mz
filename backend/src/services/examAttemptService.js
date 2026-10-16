import {
    Exam,
    ExamAttempt,
    ExamQuestion,
    Question,
    QuestionOption,
    Topic,
    University,
    Subject
} from "../models/index.js";


class ExamAttemptService {


    // =====================================================
    // START EXAM - CLIENT
    // =====================================================

    async start(
        examId,
        clientId
    ) {

        const exam =
            await Exam.findByPk(
                examId
            );


        if (!exam) {

            throw new Error(
                "Exame não encontrado"
            );

        }


        if (
            exam.status !==
            "published"
        ) {

            throw new Error(
                "Este exame ainda não está disponível"
            );

        }


        // =================================================
        // VERIFICAR TENTATIVA ABERTA
        // =================================================

        const activeAttempt =
            await ExamAttempt.findOne({

                where: {

                    exam_id:
                        examId,

                    client_id:
                        clientId,

                    status:
                        "in_progress"

                }

            });


        if (activeAttempt) {

            // =============================================
            // VERIFICAR SE EXPIROU
            // =============================================

            if (
                activeAttempt.expires_at &&
                new Date() >
                new Date(
                    activeAttempt.expires_at
                )
            ) {

                await activeAttempt.update({

                    status:
                        "expired"

                });

            } else {

                throw new Error(
                    "Você já possui uma tentativa em andamento para este exame"
                );

            }

        }


        // =================================================
        // TEMPO
        // =================================================

        const now =
            new Date();


        let expiresAt =
            null;


        if (
            exam.duration_minutes
        ) {

            expiresAt =
                new Date(
                    now.getTime() +
                    Number(
                        exam.duration_minutes
                    ) *
                    60 *
                    1000
                );

        }


        // =================================================
        // CRIAR TENTATIVA
        // =================================================

        const attempt =
            await ExamAttempt.create({

                exam_id:
                    exam.id,

                client_id:
                    clientId,

                user_id:
                    null,

                started_at:
                    now,

                expires_at:
                    expiresAt,

                status:
                    "in_progress",

                total_questions:
                    exam.total_questions,

                total_marks:
                    exam.total_marks

            });


        return await this.findById(
            attempt.id,
            clientId
        );

    }


    // =====================================================
    // FIND ATTEMPT - CLIENT
    // =====================================================

    async findById(
        id,
        clientId = null
    ) {

        const where = {
            id
        };


        if (clientId) {

            where.client_id =
                clientId;

        }


        const attempt =
            await ExamAttempt.findOne({

                where,

                include: [

                    {
                        model:
                            Exam,

                        as:
                            "exam",

                        include: [

                            {
                                model:
                                    University,

                                as:
                                    "university",

                                attributes: [
                                    "id",
                                    "name",
                                    "short_name"
                                ]
                            },

                            {
                                model:
                                    Subject,

                                as:
                                    "subject",

                                attributes: [
                                    "id",
                                    "name"
                                ]
                            }

                        ]

                    }

                ]

            });


        if (!attempt) {

            throw new Error(
                "Tentativa não encontrada"
            );

        }


        return attempt;

    }


    // =====================================================
    // GET QUESTIONS
    // =====================================================

    async getQuestions(
        attemptId,
        clientId
    ) {

        const attempt =
            await ExamAttempt.findOne({

                where: {

                    id:
                        attemptId,

                    client_id:
                        clientId

                },

                include: [

                    {
                        model:
                            Exam,

                        as:
                            "exam"
                    }

                ]

            });


        if (!attempt) {

            throw new Error(
                "Tentativa não encontrada"
            );

        }


        if (
            attempt.status !==
            "in_progress"
        ) {

            throw new Error(
                "Esta tentativa não está ativa"
            );

        }


        // =================================================
        // VERIFICAR TEMPO
        // =================================================

        if (
            attempt.expires_at &&
            new Date() >
            new Date(
                attempt.expires_at
            )
        ) {

            await attempt.update({

                status:
                    "expired"

            });


            throw new Error(
                "O tempo deste exame terminou"
            );

        }


        // =================================================
        // QUESTÕES
        // =================================================

        return await ExamQuestion.findAll({

            where: {

                exam_id:
                    attempt.exam_id

            },

            attributes: [

                "id",
                "question_number",
                "marks"

            ],

            include: [

                {

                    model:
                        Question,

                    as:
                        "question",

                    attributes: [

                        "id",
                        "statement",
                        "type",
                        "difficulty",
                        "image"

                    ],

                    include: [

                        {

                            model:
                                Topic,

                            as:
                                "topic",

                            attributes: [
                                "id",
                                "name"
                            ]

                        },

                        {

                            model:
                                QuestionOption,

                            as:
                                "options",

                            attributes: [

                                "id",
                                "option_letter",
                                "option_text",
                                "image"

                            ]

                        }

                    ]

                }

            ],

            order: [

                [
                    "question_number",
                    "ASC"
                ]

            ]

        });

    }


    // =====================================================
    // MY ATTEMPTS
    // =====================================================

    async findByClient(
        clientId
    ) {

        return await ExamAttempt.findAll({

            where: {

                client_id:
                    clientId

            },

            include: [

                {

                    model:
                        Exam,

                    as:
                        "exam",

                    attributes: [

                        "id",
                        "title",
                        "year",
                        "status"

                    ],

                    include: [

                        {

                            model:
                                University,

                            as:
                                "university",

                            attributes: [

                                "id",
                                "name",
                                "short_name"

                            ]

                        },

                        {

                            model:
                                Subject,

                            as:
                                "subject",

                            attributes: [

                                "id",
                                "name"

                            ]

                        }

                    ]

                }

            ],

            order: [

                [
                    "created_at",
                    "DESC"
                ]

            ]

        });

    }


    // =====================================================
    // ADMIN - ALL ATTEMPTS
    // =====================================================

    async findAll() {

        return await ExamAttempt.findAll({

            include: [

                {

                    model:
                        Exam,

                    as:
                        "exam",

                    attributes: [

                        "id",
                        "title",
                        "year"

                    ]

                },

                {

                    association:
                        "student",

                    attributes: [

                        "id",
                        "name",
                        "email"

                    ]

                },

                {

                    association:
                        "client",

                    attributes: [

                        "id",
                        "name",
                        "email"

                    ]

                }

            ],

            order: [

                [
                    "created_at",
                    "DESC"
                ]

            ]

        });

    }

}


export default new ExamAttemptService();

