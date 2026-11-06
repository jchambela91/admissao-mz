// =====================================================
// MIGRAÇÃO: texto de apoio nas questões do exame
//
// As questões de compreensão de texto remetem para um
// texto que o aluno tem de ler. Até agora esse texto só
// existia na digitalização do enunciado; passa a poder
// ser guardado junto da questão (exam_questions.passage)
// e mostrado no runner e na revisão do resultado.
//
// Uso:
//   node scripts/migrate_exam_question_passage.mjs            (dry-run)
//   node scripts/migrate_exam_question_passage.mjs --apply
// =====================================================

import "dotenv/config";
import { DataTypes } from "sequelize";

import { sequelize } from "../src/models/index.js";

const APPLY = process.argv.includes("--apply");
const TABLE = "exam_questions";
const COLUMN = "passage";

const [columns] = await sequelize.query(`DESCRIBE ${TABLE}`);
const exists = columns.some((column) => column.Field === COLUMN);

if (exists) {
    console.log(`${TABLE}.${COLUMN} já existe (${columns.find((c) => c.Field === COLUMN).Type})`);
} else if (!APPLY) {
    console.log(`falta ${TABLE}.${COLUMN} — MODO: dry-run (use --apply)`);
} else {
    await sequelize.getQueryInterface().addColumn(TABLE, COLUMN, {
        type: DataTypes.TEXT,
        allowNull: true
    });
    console.log(`coluna criada: ${TABLE}.${COLUMN}`);
}

await sequelize.close();
