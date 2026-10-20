import {Exam,ExamQuestion,Question,QuestionOption,Topic} from "../models/index.js";


class ExamQuestionService {
    // ==================================================
    // ADD QUESTION TO EXAM
    // ==================================================

    async add(data){
        const {
            exam_id,
            question_id,
            question_number,
            marks
        } = data;


        const exam =
            await Exam.findByPk(
                exam_id
            );


        if (!exam) {

            throw new Error(
                "Exame não encontrado"
            );

        }


        const question =
            await Question.findByPk(
                question_id
            );


        if (!question) {

            throw new Error(
                "Questão não encontrada"
            );

        }


        const alreadyExists =
            await ExamQuestion.findOne({

                where: {
                    exam_id,
                    question_id
                }

            });


        if (alreadyExists) {

            throw new Error(
                "Esta questão já pertence ao exame"
            );

        }


        const numberExists =
            await ExamQuestion.findOne({

                where: {
                    exam_id,
                    question_number
                }

            });


        if (numberExists) {

            throw new Error(
                "Já existe uma questão com este número no exame"
            );

        }


        const examQuestion =
            await ExamQuestion.create({

                exam_id,

                question_id,

                question_number,

                marks:
                    marks ??
                    question.marks ??
                    1
            });


        await this.updateExamTotals(
            exam_id
        );


        return examQuestion;
    }


    // ==================================================
    // LIST QUESTIONS FROM EXAM
    // ==================================================

    async findByExam(examId) {

        const exam =
            await Exam.findByPk(
                examId
            );


        if (!exam) {

            throw new Error(
                "Exame não encontrado"
            );

        }


        return await ExamQuestion.findAll({

            where: {
                exam_id:
                    examId
            },

            include: [
                {
                    model: Question,
                    as: "question",

                    include: [
                        {
                            model: Topic,
                            as: "topic",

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


    // ==================================================
    // UPDATE PIVOT INFORMATION
    // ==================================================

    async update(
        id,
        data
    ) {

        const examQuestion =
            await ExamQuestion.findByPk(
                id
            );


        if (!examQuestion) {

            throw new Error(
                "Questão do exame não encontrada"
            );

        }


        if (
            data.question_number &&
            data.question_number !==
                examQuestion.question_number
        ) {

            const numberExists =
                await ExamQuestion.findOne({

                    where: {
                        exam_id:
                            examQuestion.exam_id,

                        question_number:
                            data.question_number
                    }

                });


            if (numberExists) {

                throw new Error(
                    "Já existe uma questão com este número"
                );

            }

        }


        await examQuestion.update(
            data
        );


        await this.updateExamTotals(
            examQuestion.exam_id
        );


        return examQuestion;
    }


    // ==================================================
    // REMOVE
    // ==================================================

    async remove(id) {

        const examQuestion =
            await ExamQuestion.findByPk(
                id
            );


        if (!examQuestion) {

            throw new Error(
                "Questão do exame não encontrada"
            );

        }


        const examId =
            examQuestion.exam_id;


        await examQuestion.destroy();


        await this.updateExamTotals(
            examId
        );


        return {
            message:
                "Questão removida do exame"
        };
    }


    // ==================================================
    // UPDATE EXAM TOTALS
    // ==================================================

    async updateExamTotals(
        examId
    ) {

        const questions =
            await ExamQuestion.findAll({

                where: {
                    exam_id:
                        examId
                }

            });


        const totalQuestions =
            questions.length;


        const totalMarks =
            questions.reduce(
                (
                    total,
                    item
                ) => {

                    return (
                        total +
                        Number(
                            item.marks
                        )
                    );

                },
                0
            );


        await Exam.update(
            {
                total_questions:
                    totalQuestions,

                total_marks:
                    totalMarks
            },
            {
                where: {
                    id:
                        examId
                }
            }
        );

    }

}

export default new ExamQuestionService();