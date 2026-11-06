/**
 * Relatório das brochuras (gabaritos) em falta.
 *
 * Lista todos os exames em revisão, as questões já extraídas, quais
 * têm resposta (opção marcada como correcta) e quais continuam sem
 * resposta — para se reunirem os cadernos e regularizar.
 *
 * Uso:
 *   node scripts/report_brochures.mjs
 *   node scripts/report_brochures.mjs --out="D:/Admissao MZ"
 */

import "dotenv/config";
import fs from "node:fs";
import path from "node:path";

import { sequelize } from "../src/models/index.js";

const OUT_DIR =
    process.argv.find((a) => a.startsWith("--out="))?.split("=")[1] ||
    "D:/Admissao MZ";

/** [9,10,11,12,13,18] -> "9-13, 18" */
const ranges = (numbers) => {
    const sorted = [...new Set(numbers)].sort((a, b) => a - b);

    if (!sorted.length) return "—";

    const parts = [];
    let start = sorted[0];
    let prev = sorted[0];

    for (const n of sorted.slice(1)) {
        if (n === prev + 1) {
            prev = n;
            continue;
        }
        parts.push(start === prev ? `${start}` : `${start}-${prev}`);
        start = n;
        prev = n;
    }
    parts.push(start === prev ? `${start}` : `${start}-${prev}`);

    return parts.join(", ");
};

const run = async () => {
    const [exams] = await sequelize.query(`
        SELECT e.id, e.year, e.status,
               u.name AS universidade, u.short_name,
               COALESCE(s.name, 'Sem disciplina') AS disciplina,
               (SELECT COUNT(*) FROM extracted_questions x WHERE x.exam_id = e.id) AS extraidas,
               (SELECT COUNT(*) FROM exam_questions q WHERE q.exam_id = e.id) AS aprovadas,
               (SELECT GROUP_CONCAT(DISTINCT d.original_name SEPARATOR ' | ')
                  FROM exam_documents d WHERE d.exam_id = e.id) AS ficheiros
        FROM exams e
        JOIN universities u ON u.id = e.university_id
        LEFT JOIN subjects s ON s.id = e.subject_id
        WHERE e.status = 'review'
        ORDER BY u.name, disciplina, e.year
    `);

    const [semResposta] = await sequelize.query(`
        SELECT x.exam_id, x.question_number
        FROM extracted_questions x
        JOIN exams e ON e.id = x.exam_id
        WHERE e.status = 'review'
          AND NOT EXISTS (
              SELECT 1 FROM extracted_question_options o
              WHERE o.extracted_question_id = x.id AND o.is_correct = 1
          )
        ORDER BY x.exam_id, x.question_number
    `);

    const faltas = new Map();
    for (const row of semResposta) {
        const id = Number(row.exam_id);
        if (!faltas.has(id)) faltas.set(id, []);
        faltas.get(id).push(Number(row.question_number));
    }

    const rows = exams.map((exam) => {
        const id = Number(exam.id);
        const extraidas = Number(exam.extraidas) || 0;
        const numeros = faltas.get(id) || [];
        const comResposta = extraidas - numeros.length;

        let situacao;
        if (extraidas === 0) situacao = "Falta enunciado legível";
        else if (numeros.length === 0) situacao = "Pronto a publicar";
        else situacao = "Falta gabarito";

        return {
            exame: id,
            universidade: exam.universidade,
            sigla: exam.short_name || "",
            disciplina: exam.disciplina,
            ano: Number(exam.year),
            extraidas,
            comResposta,
            semResposta: numeros.length,
            numerosEmFalta: ranges(numeros),
            aprovadas: Number(exam.aprovadas) || 0,
            situacao,
            ficheiros: exam.ficheiros || "—"
        };
    });

    const totalExtraidas = rows.reduce((acc, r) => acc + r.extraidas, 0);
    const totalSemResposta = rows.reduce((acc, r) => acc + r.semResposta, 0);
    const semMaterial = rows.filter((r) => r.extraidas === 0).length;
    const incompletos = rows.filter((r) => r.extraidas > 0 && r.semResposta > 0).length;
    const prontos = rows.filter((r) => r.situacao === "Pronto a publicar").length;

    const stamp = new Date().toISOString().slice(0, 10);

    const byUniversity = new Map();
    for (const row of rows) {
        if (!byUniversity.has(row.universidade)) byUniversity.set(row.universidade, []);
        byUniversity.get(row.universidade).push(row);
    }

    const md = [];

    md.push("# Brochuras necessárias — exames em revisão");
    md.push("");
    md.push(`Gerado em ${stamp} a partir da base de dados da Admissão MZ.`);
    md.push("");
    md.push("## Resumo");
    md.push("");
    md.push(`- Exames em revisão: **${rows.length}**`);
    md.push(`- Universidades envolvidas: **${byUniversity.size}**`);
    md.push(`- Questões já extraídas: **${totalExtraidas}**`);
    md.push(`- Questões sem resposta (a precisar de gabarito): **${totalSemResposta}**`);
    md.push(`- Exames sem enunciado legível: **${semMaterial}**`);
    md.push(`- Exames com gabarito incompleto: **${incompletos}**`);
    md.push(`- Exames já completos (só falta republicar): **${prontos}**`);
    md.push("");
    md.push(
        "> \"Sem resposta\" são questões que o OCR extraiu mas cuja brochura disponível não traz a alternativa correcta. " +
            "Com o caderno do ano indicado, o importador aplica as respostas e o exame fica publicável."
    );
    md.push("");
    md.push("## Lista de compras por universidade");
    md.push("");

    for (const [universidade, list] of byUniversity) {
        const need = new Map();
        for (const r of list) {
            if (r.situacao === "Pronto a publicar") continue;
            if (!need.has(r.disciplina)) need.set(r.disciplina, new Map());
            const m = need.get(r.disciplina);
            const label =
                r.situacao === "Falta enunciado legível"
                    ? "enunciado + caderno"
                    : `${r.semResposta} resposta(s) em falta`;
            m.set(r.ano, label);
        }
        md.push(`### ${universidade} — ${list.length} exame(s)`);
        md.push("");
        if (!need.size) {
            md.push("_Nada em falta._");
            md.push("");
            continue;
        }
        for (const [disc, anos] of need) {
            const partes = [...anos.entries()]
                .sort((a, b) => a[0] - b[0])
                .map(([ano, label]) => `${ano} (${label})`);
            md.push(`- **${disc}**: ${partes.join("; ")}`);
        }
        md.push("");
    }

    md.push("## Detalhe por exame");
    md.push("");

    for (const [universidade, list] of byUniversity) {
        md.push(`### ${universidade}`);
        md.push("");
        md.push(
            "| Exame | Disciplina | Ano | Extraídas | Com resposta | Sem resposta | Nº em falta | Situação | Ficheiro actual |"
        );
        md.push("|---|---|---|---|---|---|---|---|---|");
        for (const r of list) {
            md.push(
                `| #${r.exame} | ${r.disciplina} | ${r.ano} | ${r.extraidas} | ${r.comResposta} | ${r.semResposta} | ${r.numerosEmFalta} | ${r.situacao} | ${String(r.ficheiros).replace(/\|/g, "/")} |`
            );
        }
        md.push("");
    }

    const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const csv = [
        "exame,universidade,sigla,disciplina,ano,extraidas,com_resposta,sem_resposta,numeros_em_falta,aprovadas,situacao,ficheiros",
        ...rows.map((r) =>
            [
                r.exame,
                esc(r.universidade),
                esc(r.sigla),
                esc(r.disciplina),
                r.ano,
                r.extraidas,
                r.comResposta,
                r.semResposta,
                esc(r.numerosEmFalta),
                r.aprovadas,
                esc(r.situacao),
                esc(r.ficheiros)
            ].join(",")
        )
    ].join("\n");

    fs.mkdirSync(OUT_DIR, { recursive: true });

    const mdPath = path.join(OUT_DIR, `RELATORIO-BROCHURAS-${stamp}.md`);
    const csvPath = path.join(OUT_DIR, `RELATORIO-BROCHURAS-${stamp}.csv`);

    fs.writeFileSync(mdPath, md.join("\n"), "utf8");
    fs.writeFileSync(csvPath, csv, "utf8");

    console.log(
        JSON.stringify(
            {
                exames: rows.length,
                universidades: byUniversity.size,
                extraidas: totalExtraidas,
                sem_resposta: totalSemResposta,
                sem_material: semMaterial,
                gabarito_incompleto: incompletos,
                prontos_a_publicar: prontos,
                md: mdPath,
                csv: csvPath
            },
            null,
            2
        )
    );

    // resumo por universidade para o terminal
    const resumo = [...byUniversity.entries()].map(([uni, list]) => ({
        universidade: uni,
        exames: list.length,
        sem_resposta: list.reduce((a, r) => a + r.semResposta, 0),
        sem_enunciado: list.filter((r) => r.extraidas === 0).length
    }));
    console.log(JSON.stringify(resumo, null, 1));

    await sequelize.close();
};

run().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
});
