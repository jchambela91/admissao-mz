// =====================================================
// CORREÇÃO — DUPLICADOS "(Variante X)" DO PASSEI
//
// A primeira versão do importador criava um exame novo
// com sufixo "(Variante I/II/III)" quando já existia um
// rascunho local com o mesmo título base. Este script:
//
//  - move as questões do duplicado para o exame base
//    quando o base ainda não tem questões; ou
//  - remove o duplicado quando o base já tem questões.
//
// Uso: node scripts/fix_passei_variant_duplicates.mjs [--apply]
// =====================================

import "dotenv/config";
import { Op } from "sequelize";
import {
    sequelize,
    Exam,
    ExamQuestion,
    Question,
    QuestionOption
} from "../src/models/index.js";

const APPLY = process.argv.includes("--apply");

const variants = await Exam.findAll({
    where: { title: { [Op.like]: "%(Variante %" } },
    order: [["id", "ASC"]]
});

console.log(`${variants.length} exame(s) com sufixo de variante`);

let merged = 0;
let removed = 0;

for (const variant of variants) {
    const baseTitle = variant.title.replace(/\s*\(Variante [^)]+\)\s*$/, "").trim();
    const base = await Exam.findOne({ where: { title: baseTitle } });

    if (!base) {
        console.log(`- ${variant.id}: sem base "${baseTitle}" — renomear`);
        if (APPLY) {
            await variant.update({ title: baseTitle });
        }
        continue;
    }

    const [baseCount, variantCount] = await Promise.all([
        ExamQuestion.count({ where: { exam_id: base.id } }),
        ExamQuestion.count({ where: { exam_id: variant.id } })
    ]);

    if (baseCount === 0 && variantCount > 0) {
        console.log(
            `- ${variant.id} -> ${base.id}: mover ${variantCount} questões` +
            ` para "${baseTitle}"`
        );

        if (APPLY) {
            await sequelize.transaction(async (transaction) => {
                await ExamQuestion.update(
                    { exam_id: base.id },
                    { where: { exam_id: variant.id }, transaction }
                );

                await base.update({
                    subject_id: variant.subject_id,
                    duration_minutes: variant.duration_minutes,
                    total_marks: variant.total_marks,
                    total_questions: variant.total_questions,
                    status: variant.status,
                    description: variant.description
                }, { transaction });

                await variant.destroy({ transaction });
            });
        }

        merged += 1;
        continue;
    }

    console.log(
        `- ${variant.id}: base ${base.id} já tem ${baseCount} questões` +
        ` — remover duplicado (${variantCount} questões)`
    );

    if (APPLY) {
        await sequelize.transaction(async (transaction) => {
            const links = await ExamQuestion.findAll({
                where: { exam_id: variant.id },
                attributes: ["question_id"],
                transaction
            });

            const ids = links.map((link) => link.question_id);

            if (ids.length) {
                await QuestionOption.destroy({
                    where: { question_id: ids },
                    transaction
                });
                await Question.destroy({
                    where: { id: ids },
                    transaction
                });
            }

            await ExamQuestion.destroy({
                where: { exam_id: variant.id },
                transaction
            });
            await variant.destroy({ transaction });
        });
    }

    removed += 1;
}

console.log(
    APPLY
        ? `\nOK: ${merged} fundido(s), ${removed} removido(s).`
        : `\nDry-run: ${merged} a fundir, ${removed} a remover. Use --apply.`
);

await sequelize.close();
