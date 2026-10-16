import sequelize from "../src/config/database.js";
import { QueryTypes } from "sequelize";

const term = process.argv[2] || "Aptidão em Desenho";

const rows = await sequelize.query(
    `
    SELECT
        sub.id           AS subject_id,
        sub.name         AS subject_name,
        c.id             AS course_id,
        c.name           AS course_name,
        cs.required      AS required,
        f.id             AS faculty_id,
        f.name           AS faculty_name,
        u.name           AS university_name
    FROM subjects sub
    LEFT JOIN course_subjects cs ON cs.subject_id = sub.id
    LEFT JOIN courses c          ON c.id = cs.course_id
    LEFT JOIN faculties f        ON f.id = c.faculty_id
    LEFT JOIN universities u     ON u.id = c.university_id
    WHERE sub.name LIKE :term
    ORDER BY faculty_name, course_name
    `,
    {
        replacements: { term: `%${term}%` },
        type: QueryTypes.SELECT
    }
);

if (rows.length === 0) {
    console.log(`Nenhuma disciplina encontrada com "${term}".`);
} else {
    for (const r of rows) {
        console.log(
            [
                `Disciplina : ${r.subject_name} (id ${r.subject_id})`,
                `Faculdade  : ${r.faculty_name ?? "(sem faculdade)"} (id ${r.faculty_id ?? "-"})`,
                `Curso      : ${r.course_name ?? "(sem curso)"} (id ${r.course_id ?? "-"})`,
                `Univers.   : ${r.university_name ?? "-"}`,
                `Obrigatória: ${r.required === null ? "-" : r.required ? "sim" : "não"}`
            ].join("\n") + "\n" + "-".repeat(60)
        );
    }
}

await sequelize.close();
