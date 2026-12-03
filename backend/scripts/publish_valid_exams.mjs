#!/usr/bin/env node

// =====================================================
// LIMPEZA DAS DESCRIÇÕES DO PASSEI + PUBLICAÇÃO
//
// 1. Lê os exames com a descrição
//      "Importado do Passei! (exame #NNN) — aguarda gabarito."
//    guarda o mapa exame local -> exame Passei em
//    scripts/passei_exam_ids.json (é o que permite ir buscar
//    os gabaritos mais tarde) e limpa a descrição.
//
// 2. Tenta publicar todos os exames que ainda não estão
//    publicados (review/draft), usando exactamente a mesma
//    validação do painel (ExamService.publish): pelo menos
//    uma questão, no mínimo 2 alternativas com texto e
//    exactamente 1 resposta correcta por questão.
//
// 3. No fim imprime um relatório: o que foi limpo, o que
//    ficou publicado e, para o que continuou fora, o motivo.
//
// Uso (pasta backend, no VPS ou local):
//   node scripts/publish_valid_exams.mjs
//   node scripts/publish_valid_exams.mjs --dry-run
//
// É idempotente: correr duas vezes não duplica nem estraga
// nada; a segunda passagem só confirma o estado.
// =====================================================

import "dotenv/config";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { Op } from "sequelize";

import sequelize from "../src/config/database.js";
import {
    Exam,
    ExamQuestion,
    Question,
    QuestionOption
} from "../src/models/index.js";
import ExamService from "../src/services/examService.js";

const APPLY = !process.argv.includes("--dry-run");
const DESC_PATTERN = "Importado do Passei%";
const DATABASE = String(process.env.DB_NAME || "").trim();

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const MAP_FILE = path.join(SCRIPT_DIR, "passei_exam_ids.json");
const REPORT_FILE = path.join(SCRIPT_DIR, "publish_valid_exams_report.json");

const rule = (char = "=") => console.log(char.repeat(72));

/*
 * O mapa exame local -> exame Passei só faz sentido na base onde
 * foi criado (os ids locais diferem entre a máquina e o VPS).
 * O ficheiro guarda o nome da base e é ignorado quando não coincide.
 */
const lerMapa = () => {
    if (!fs.existsSync(MAP_FILE)) return {};

    try {
        const dados = JSON.parse(fs.readFileSync(MAP_FILE, "utf8"));

        // Formato antigo (mapa simples): só serve para a base local
        // onde foi criado, por isso não é reaproveitado às cegas.
        if (!dados || !dados.exams) return {};

        if (String(dados.database || "") !== DATABASE) return {};

        return dados.exams;
    } catch (error) {
        return {};
    }
};

const resumoPorStatus = async () => {
    const linhas = await Exam.findAll({
        attributes: ["status"],
        raw: true
    });

    const contagem = {};
    for (const linha of linhas) {
        contagem[linha.status] = (contagem[linha.status] || 0) + 1;
    }

    return contagem;
};

// =====================================================
// 1. DESCRIÇÕES DO PASSEI
// =====================================================

const limparDescricoes = async () => {
    const exames = await Exam.findAll({
        where: { description: { [Op.like]: DESC_PATTERN } },
        attributes: ["id", "description"],
        order: [["id", "ASC"]]
    });

    const mapa = {};
    const semNumero = [];

    for (const exam of exames) {
        const encontrado = String(exam.description || "").match(/#(\d+)/);

        if (!encontrado) {
            semNumero.push(exam.id);
            continue;
        }

        mapa[exam.id] = Number(encontrado[1]);
    }

    // Junta ao mapa já existente desta mesma base (exames limpos
    // numa passagem anterior não são perdidos).
    const mapaFinal = { ...lerMapa(), ...mapa };

    if (APPLY && Object.keys(mapaFinal).length) {
        fs.writeFileSync(MAP_FILE, JSON.stringify({
            database: DATABASE,
            exams: mapaFinal
        }, null, 2));
    }

    let limpos = 0;

    if (APPLY && exames.length) {
        const ids = exames.map((exam) => exam.id);

        limpos = await Exam.update(
            { description: null },
            { where: { id: ids } }
        ).then(([afetados]) => afetados);
    }

    return {
        encontrados: exames.length,
        mapeados: Object.keys(mapa).length,
        semNumero,
        limpos: APPLY ? limpos : 0,
        mapaFinal
    };
};

// =====================================================
// 2. PUBLICAÇÃO
// =====================================================

const publicarValidos = async () => {
    const exames = await Exam.findAll({
        where: { status: { [Op.in]: ["review", "draft"] } },
        attributes: ["id", "title", "year", "total_questions", "status"],
        order: [["id", "ASC"]]
    });

    const publicados = [];
    const falhas = [];

    for (const exam of exames) {
        if (!APPLY) continue;

        try {
            await ExamService.publish(exam.id);
            publicados.push({
                id: exam.id,
                titulo: exam.title,
                ano: exam.year,
                questoes: exam.total_questions
            });
        } catch (error) {
            falhas.push({
                id: exam.id,
                titulo: exam.title,
                ano: exam.year,
                status: exam.status,
                motivo: error.message
            });
        }
    }

    return { analisados: exames.length, publicados, falhas };
};

// =====================================================
// 3. MOTIVO DE NÃO PUBLICAR
// =====================================================

const classificar = async (examId) => {
    const links = await ExamQuestion.findAll({
        where: { exam_id: examId },
        include: [
            {
                model: Question,
                as: "question",
                include: [
                    {
                        model: QuestionOption,
                        as: "options",
                        attributes: ["option_text", "is_correct"]
                    }
                ]
            }
        ]
    });

    if (!links.length) return "sem-questoes";

    let semAlternativas = 0;
    let semGabarito = 0;

    for (const link of links) {
        const opcoes = (link.question?.options || []).filter(
            (option) => String(option.option_text || "").trim()
        );

        const certas = opcoes.filter((option) => option.is_correct === true);

        if (opcoes.length < 2) semAlternativas += 1;
        else if (certas.length === 0) semGabarito += 1;
        else if (certas.length > 1) semGabarito += 1;
    }

    if (semAlternativas && semGabarito) return "misto";
    if (semAlternativas) return "sem-alternativas";
    if (semGabarito) return "sem-gabarito";

    return "outro";
};

const classificarRestantes = async () => {
    const exames = await Exam.findAll({
        where: { status: { [Op.not]: "published" } },
        attributes: ["id", "title", "year", "status"],
        order: [["id", "ASC"]]
    });

    const porMotivo = {};
    const detalhes = [];

    for (const exam of exames) {
        const motivo = await classificar(exam.id);

        porMotivo[motivo] = (porMotivo[motivo] || 0) + 1;
        detalhes.push({
            id: exam.id,
            titulo: exam.title,
            ano: exam.year,
            status: exam.status,
            motivo
        });
    }

    return { total: exames.length, porMotivo, detalhes };
};

// =====================================================
// EXECUÇÃO
// =====================================================

const main = async () => {
    rule();
    console.log("PUBLICAÇÃO DE EXAMES — LIMPEZA DAS DESCRIÇÕES DO PASSEI");
    rule();
    console.log("Base de dados :", process.env.DB_NAME || "(do .env)");
    console.log("Modo          :", APPLY ? "A APLICAR alterações" : "simulação (--dry-run)");
    console.log("");

    const antes = await resumoPorStatus();
    console.log("Estado inicial:", antes);
    console.log("");

    // ---------------------------------------------
    // 1
    // ---------------------------------------------
    rule("-");
    console.log("1. DESCRIÇÕES \"Importado do Passei…\"");
    rule("-");

    const descricoes = await limparDescricoes();

    console.log("Encontradas :", descricoes.encontrados);
    console.log("Com nº Passei:", descricoes.mapeados);
    console.log("Sem nº      :", descricoes.semNumero.length ? descricoes.semNumero.join(", ") : "0");
    console.log("Limpas      :", descricoes.limpos);
    console.log("Mapa guardado:", path.relative(process.cwd(), MAP_FILE),
        `(${Object.keys(descricoes.mapaFinal).length} exames)`);
    console.log("");

    // ---------------------------------------------
    // 2
    // ---------------------------------------------
    rule("-");
    console.log("2. PUBLICAÇÃO DOS EXAMES QUE PASSAM NA VALIDAÇÃO");
    rule("-");

    const publicacao = await publicarValidos();

    console.log("Analisados        :", publicacao.analisados);

    if (!APPLY) {
        console.log("(simulação: nada foi publicado)");
    } else {
        console.log("Publicados agora  :", publicacao.publicados.length);
        console.log("Continuam fora    :", publicacao.falhas.length);

        if (publicacao.publicados.length) {
            console.log("");
            console.log("Publicados:");
            for (const item of publicacao.publicados) {
                console.log(`  #${item.id} · ${item.ano || "----"} · ${item.questoes} questões · ${item.titulo}`);
            }
        }
    }
    console.log("");

    // ---------------------------------------------
    // 3
    // ---------------------------------------------
    rule("-");
    console.log("3. RELATÓRIO FINAL");
    rule("-");

    const depois = await resumoPorStatus();
    const restantes = await classificarRestantes();

    console.log("Estado final:", depois);
    console.log("");
    console.log("Exames fora de publicação:", restantes.total);
    for (const [motivo, total] of Object.entries(restantes.porMotivo)) {
        console.log(`  ${motivo}: ${total}`);
    }

    if (restantes.total) {
        console.log("");
        console.log("Amostra do que falta:");
        for (const item of restantes.detalhes.slice(0, 15)) {
            console.log(`  #${item.id} · ${item.ano || "----"} · ${item.motivo} · ${item.titulo}`);
        }
        if (restantes.total > 15) {
            console.log(`  … e mais ${restantes.total - 15} (lista completa no ficheiro do relatório)`);
        }
    }

    if (publicacao.falhas.length) {
        console.log("");
        console.log("Motivos devolvidos pela validação:");
        const agrupado = {};
        for (const falha of publicacao.falhas) {
            const chave = falha.motivo
                .replace(/[\d,\s]+/g, " ")
                .replace(/\s+/g, " ")
                .trim()
                .slice(0, 90);
            agrupado[chave] = (agrupado[chave] || 0) + 1;
        }
        for (const [motivo, total] of Object.entries(agrupado)) {
            console.log(`  ${total}x ${motivo}`);
        }
    }

    if (APPLY) {
        fs.writeFileSync(REPORT_FILE, JSON.stringify({
            data: new Date().toISOString(),
            base: process.env.DB_NAME || null,
            estado_inicial: antes,
            descricoes_limpas: descricoes.limpos,
            publicados: publicacao.publicados,
            falhas: publicacao.falhas,
            estado_final: depois,
            restantes: restantes.detalhes
        }, null, 2));

        console.log("");
        console.log("Relatório gravado em:",
            path.relative(process.cwd(), REPORT_FILE));
    }

    console.log("");
    rule();
};

try {
    await main();
    await sequelize.close();
    process.exit(0);
} catch (error) {
    console.error("");
    console.error("FALHOU:", error.message);
    console.error(error.stack);
    await sequelize.close().catch(() => {});
    process.exit(1);
}
