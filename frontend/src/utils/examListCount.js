// A contagem da revisão não se soma ao total nem deve ser enviada ao editar a prova.
export function examListCount(exam) {
    const total = Number(exam.total_questions) || 0;
    if (exam.status !== "review" || total > 0) return total;
    return Number(exam.review_question_count) || 0;
}
