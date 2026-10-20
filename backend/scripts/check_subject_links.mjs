// Que disciplinas estão ligadas a cursos? (percurso do aluno)
import "dotenv/config";
import sequelize from "../src/config/database.js";
import { QueryTypes } from "sequelize";

const rows = await sequelize.query(
    `
    SELECT sub.id, sub.name,
           COUNT(cs.id) AS vinculos,
           GROUP_CONCAT(DISTINCT c.name SEPARATOR ' | ') AS cursos
    FROM subjects sub
    LEFT JOIN course_subjects cs ON cs.subject_id = sub.id
    LEFT JOIN courses c ON c.id = cs.course_id
    WHERE sub.id IN (1, 2, 7, 8, 9, 10, 11, 12, 13, 33, 34)
    GROUP BY sub.id, sub.name
    ORDER BY sub.id
    `,
    { type: QueryTypes.SELECT }
);

console.log("=== VÍNCULOS DISCIPLINA -> CURSO ===");
for (const r of rows) {
    console.log(
        `  id ${String(r.id).padStart(2)} ${r.name.padEnd(14)} ` +
        `vinculos=${r.vinculos} cursos=${r.cursos ?? "-"}`
    );
}

// tópicos existentes por disciplina
const topics = await sequelize.query(
    `
    SELECT subject_id, COUNT(*) AS n
    FROM topics
    WHERE subject_id IN (1, 2, 7, 33, 34)
    GROUP BY subject_id
    `,
    { type: QueryTypes.SELECT }
);
console.log("\n=== TÓPICOS POR DISCIPLINA ===");
for (const t of topics) {
    console.log(`  subject ${t.subject_id}: ${t.n} tópicos`);
}
if (topics.length === 0) console.log("  (nenhum)");

await sequelize.close();
