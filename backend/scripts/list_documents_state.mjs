// Documentos (PDF enunciado) associados a cada exame.
import "dotenv/config";
import { sequelize, Exam, ExamDocument }
    from "../src/models/index.js";

await sequelize.authenticate();

const docs = await ExamDocument.findAll({
    include: [{ model: Exam, as: "exam" }],
    order: [["exam_id", "ASC"]]
});

console.log("exam_id | ano | doc id | ficheiro | tamanho");

for (const d of docs) {
    console.log(
        `${d.exam_id} | ${d.exam?.year} | ${d.id} | ` +
        `${d.file_name ?? d.filename ?? d.file_path} | ` +
        `${d.file_size ?? "?"}`
    );
}

if (!docs.length) console.log("(sem documentos)");

const noDoc = await Exam.findAll({
    include: [{
        model: ExamDocument, as: "documents",
        required: false
    }],
    where: { id: { [sequelize.Sequelize.Op.gt]: 1 } },
    order: [["id", "ASC"]]
});

console.log("\nExames sem documento:");
for (const e of noDoc) {
    if (!e.documents || e.documents.length === 0) {
        console.log(`  ${e.id} | ${e.year} | ${e.title}`);
    }
}

await sequelize.close();
