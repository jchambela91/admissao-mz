import { Op } from "sequelize";
import {
    Course,
    Exam,
    Faculty,
    Subject,
    University
} from "../models/index.js";

class PublicService {
    async stats() {
        const [universities, faculties, courses, subjects, exams] = await Promise.all([
            University.count(),
            Faculty.count(),
            Course.count(),
            Subject.count(),
            Exam.count({ where: { status: "published" } })
        ]);

        return { universities, faculties, courses, subjects, exams };
    }

    async catalog(query = {}) {
        const where = { status: "published" };
        const year = Number(query.year);
        const universityId = Number(query.university_id);
        const subjectId = Number(query.subject_id);

        if (Number.isInteger(year) && year > 0) where.year = year;
        if (Number.isInteger(universityId) && universityId > 0) where.university_id = universityId;
        if (Number.isInteger(subjectId) && subjectId > 0) where.subject_id = subjectId;

        if (String(query.search || "").trim()) {
            where.title = { [Op.like]: `%${String(query.search).trim()}%` };
        }

        const [exams, universities, catalogExams] = await Promise.all([
            Exam.findAll({
                where,
                include: [
                    { model: University, as: "university", attributes: ["id", "name", "short_name"] },
                    { model: Subject, as: "subject", attributes: ["id", "name"] }
                ],
                attributes: [
                    "id", "university_id", "subject_id", "title", "year",
                    "duration_minutes", "total_questions", "exam_type"
                ],
                order: [["year", "DESC"], ["id", "DESC"]]
            }),
            University.findAll({ attributes: ["id", "name", "short_name"], order: [["name", "ASC"]] }),
            // Catálogo completo (inclui exames em revisão, à
            // espera de gabarito) para as disciplinas e anos do
            // painel de filtros não ficarem vazios.
            Exam.findAll({
                where: { status: ["published", "review"] },
                include: [
                    { model: Subject, as: "subject", attributes: ["id", "name"] }
                ],
                attributes: ["university_id", "subject_id", "year"],
                order: [["year", "DESC"]]
            })
        ]);

        const subjectsByUniversity = {};
        const yearsByUniversity = {};

        catalogExams.forEach((exam) => {
            const universityId = Number(exam.university_id);

            if (!subjectsByUniversity[universityId]) {
                subjectsByUniversity[universityId] = [];
            }
            if (!yearsByUniversity[universityId]) {
                yearsByUniversity[universityId] = [];
            }

            if (exam.subject) {
                const exists = subjectsByUniversity[universityId].some(
                    (subject) => subject.id === exam.subject.id
                );

                if (!exists) {
                    subjectsByUniversity[universityId].push({
                        id: exam.subject.id,
                        name: exam.subject.name
                    });
                }
            }

            if (!yearsByUniversity[universityId].includes(exam.year)) {
                yearsByUniversity[universityId].push(exam.year);
            }
        });

        Object.values(subjectsByUniversity).forEach((list) =>
            list.sort((a, b) => a.name.localeCompare(b.name, "pt"))
        );

        Object.values(yearsByUniversity).forEach((list) =>
            list.sort((a, b) => b - a)
        );

        const years = [...new Set(exams.map((exam) => exam.year))].sort((a, b) => b - a);

        // Só mostramos disciplinas que têm pelo menos um exame publicado.
        const subjectMap = new Map();
        exams.forEach((exam) => {
            if (exam.subject && !subjectMap.has(exam.subject.id)) {
                subjectMap.set(exam.subject.id, { id: exam.subject.id, name: exam.subject.name });
            }
        });

        const subjects = [...subjectMap.values()].sort((a, b) => a.name.localeCompare(b.name, "pt"));

        return {
            exams: exams.map((exam) => exam.toJSON()),
            filters: {
                universities: universities.map((university) => university.toJSON()),
                subjects,
                years,
                subjects_by_university: subjectsByUniversity,
                years_by_university: yearsByUniversity
            },
            total: exams.length
        };
    }

    async home() {
        const [stats, exams] = await Promise.all([
            this.stats(),
            Exam.findAll({
                where: { status: "published" },
                include: [{ model: University, as: "university", attributes: ["short_name"] }],
                attributes: ["id", "year", "university_id"],
                order: [["year", "DESC"]],
                limit: 5
            })
        ]);

        return {
            ...stats,
            latest_exams: exams.map((exam) => ({
                id: exam.id,
                year: exam.year,
                university: exam.university?.short_name || ""
            }))
        };
    }
}

export default new PublicService();
