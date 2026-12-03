#!/usr/bin/env node

// =====================================================
// GABARITOS OFICIAIS DO PASSEI! → EXAMES LOCAIS
//
// Os exames importados do Passei! entraram sem gabarito
// (a lista pública traz enunciados e opções, mas as
// respostas estão no guia de correcção, que exige o
// token da conta). Este script vai buscar esse guia —
// a fonte de correcção oficial do exame — e marca a
// alternativa correcta de cada questão.
//
// Não inventa respostas: só escreve quando o guia
// indica exactamente uma alternativa certa para a
// questão encontrada. O resto fica como está e aparece
// no relatório.
//
// Pré-requisitos:
//   1. Ter corrido antes `node scripts/publish_valid_exams.mjs`
//      (gera scripts/passei_exam_ids.json com os ids DESTA base).
//   2. PASSEI_TOKEN definido no .env do backend.
//
// Uso (pasta backend):
//   node scripts/apply_passei_keys.mjs                (simulação)
//   node scripts/apply_passei_keys.mjs --apply         (aplica)
//   node scripts/apply_passei_keys.mjs --apply --limit=10
//   node scripts/apply_passei_keys.mjs --apply --exam=188
//
// É idempotente: questões que já tenham uma resposta
// correcta não são mexidas (use --force para regravar).
// =====================================================

import "dotenv/config";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

import sequelize from "../src/config/database.js";
import {
    Exam,
    ExamQuestion,
    Question,
    QuestionOption
} from "../src/models/index.js";
import ExamService from "../src/services/examService.js";
import PdfExtractionService from "../src/services/pdfExtractionService.js";

const API = "https://api.passei.academy/api";
const TOKEN = String(process.env.PASSEI_TOKEN || "").trim();
const DATABASE = String(process.env.DB_NAME || "").trim();

const APPLY = process.argv.includes("--apply");
const FORCE = process.argv.includes("--force");

const LIMIT = Number(
    (process.argv.find((arg) => arg.startsWith("--limit=")) || "").split("=")[1]
) || 0;

const ONLY_EXAM = Number(
    (process.argv.find((arg) => arg.startsWith("--exam=")) || "").split("=")[1]
) || 0;

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const MAP_FILE = path.join(SCRIPT_DIR, "passei_exam_ids.json");
const GUIDE_DIR = path.join(SCRIPT_DIR, ".passei_guias");
const REPORT_FILE = path.join(SCRIPT_DIR, "apply_passei_keys_report.json");

const rule = (char = "=") => console.log(char.repeat(72));
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// ---------------------------------------------
// TEXTO
// ---------------------------------------------

const normalize = (value) =>
    String(value || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, " ")
        .trim();

// ---------------------------------------------
// MAPA (exame local -> exame Passei)
// ---------------------------------------------

const lerMapa = () => {
    if (!fs.existsSync(MAP_FILE)) {
        throw new Error(
            "Falta scripts/passei_exam_ids.json — corra primeiro " +
            "`node scripts/publish_valid_exams.mjs` (é ele que o gera)."
        );
    }

    const dados = JSON.parse(fs.readFileSync(MAP_FILE, "utf8"));

    if (!dados?.exams) {
        throw new Error("scripts/passei_exam_ids.json está num formato inesperado.");
    }

    if (String(dados.database || "") !== DATABASE) {
        throw new Error(
            `O mapa foi criado na base "${dados.database}" e esta é "${DATABASE}". ` +
            "Corra `node scripts/publish_valid_exams.mjs` nesta base: as descrições " +
            "ainda com \"Importado do Passei! (exame #NNN)\" regeneram o mapa certo."
        );
    }

    return dados.exams;
};

// ---------------------------------------------
// PASSEI! (lista, detalhe e guia)
// ---------------------------------------------

const fetchJson = async (url) => {
    const response = await fetch(url, { headers: { Accept: "application/json" } });

    if (!response.ok) {
        throw new Error(`GET ${url} -> ${response.status} ${response.statusText}`);
    }

    return await response.json();
};

if (!fs.existsSync(GUIDE_DIR)) fs.mkdirSync(GUIDE_DIR, { recursive: true });

const fetchGuideText = async (examId) => {
    if (!TOKEN) throw new Error("Falta a variável PASSEI_TOKEN no .env do backend");

    const cachePath = path.join(GUIDE_DIR, `guia-${examId}.pdf`);

    if (!fs.existsSync(cachePath) || fs.statSync(cachePath).size <= 5000) {
        const response = await fetch(`${API}/exames/${examId}/pdf-guia`, {
            headers: { Accept: "application/pdf", Authorization: `Bearer ${TOKEN}` }
        });

        if (!response.ok) {
            throw new Error(
                `Guia ${examId} -> ${response.status} ${response.statusText}` +
                (response.status === 401 ? " (token inválido/expirado)" : "")
            );
        }

        const buffer = Buffer.from(await response.arrayBuffer());
        fs.writeFileSync(cachePath, buffer);
    }

    const pdf = await PdfExtractionService.readPdf(cachePath);
    return String(pdf?.text || "");
};

/*
 * O guia traz, para cada questão, a alternativa marcada.
 * O formato conhecido é "[CORRECTA] A"; ficam também
 * aceites variantes comuns ("Resposta: A", "Gabarito: A")
 * porque o PDF muda de exame para exame.
 */
const parseGuide = (text) => {
    const answers = new Map();

    const starts = [...text.matchAll(/^\s*(\d{1,3})\s*[.)\-]?\s/gm)];
    const blocks = starts.map((match, index) => ({
        number: Number(match[1]),
        text: text.slice(
            match.index,
            index + 1 < starts.length ? starts[index + 1].index : text.length
        )
    }));

    const pickLetter = (block) => {
        const marcada = block.match(/\[CORRECTA\]\s*([A-E])/i);
        if (marcada) return marcada[1].toUpperCase();

        const rotulada = block.match(
            /(?:resposta\s*(?:correcta|correta|sugerida)?|gabarito|alternativa\s*correcta)\s*[:\-–]\s*\(?([A-E])\)?/i
        );
        if (rotulada) return rotulada[1].toUpperCase();

        return null;
    };

    for (const block of blocks) {
        const letter = pickLetter(block.text);
        if (!letter) continue;

        // Se a mesma questão aparecer repetida no PDF com
        // respostas diferentes, a marcação não é fiável.
        if (answers.has(block.number) && answers.get(block.number) !== letter) {
            answers.set(block.number, null);
            continue;
        }

        answers.set(block.number, letter);
    }

    return answers;
};

// ---------------------------------------------
// EMPARELHAR QUESTÕES
// ---------------------------------------------

/*
 * Associação questão local <-> questão Passei.
 * Primeiro pelo texto do enunciado (o importador guardou
 * o enunciado tal e qual); se não houver confiança
 * suficiente e as contagens coincidirem, usa a ordem.
 */
const emparelhar = (perguntas, locais) => {
    const porTexto = new Map();
    const usado = new Set();

    const chave = (texto) => normalize(texto).slice(0, 120);

    for (const pergunta of perguntas) {
        const k = chave(pergunta.enunciado);
        if (k && !porTexto.has(k)) porTexto.set(k, pergunta);
    }

    const pares = new Map(); // questionNumber local -> pergunta passei

    for (const local of locais) {
        const textoLocal = normalize(local.question.statement);

        let melhor = null;

        for (const [k, pergunta] of porTexto) {
            if (usado.has(pergunta.numero)) continue;
            if (!k || k.length < 20) continue;
            if (!textoLocal.includes(k)) continue;

            if (!melhor || k.length > melhor.chave.length) {
                melhor = { pergunta, chave: k };
            }
        }

        if (melhor) {
            usado.add(melhor.pergunta.numero);
            pares.set(local.question_number, melhor.pergunta);
        }
    }

    // Sem texto suficiente: só confia na ordem se as listas
    // tiverem exactamente o mesmo tamanho.
    if (pares.size < locais.length && perguntas.length === locais.length) {
        for (const local of locais) {
            if (pares.has(local.question_number)) continue;

            const pergunta = perguntas.find(
                (item) =>
                    Number(item.numero) === Number(local.question_number) &&
                    !usado.has(item.numero)
            );

            if (pergunta) {
                pares.set(local.question_number, pergunta);
                usado.add(pergunta.numero);
            }
        }
    }

    return pares;
};

// ---------------------------------------------
// APLICAR NUM EXAME
// ---------------------------------------------

const carregarQuestoes = async (examId) => {
    return await ExamQuestion.findAll({
        where: { exam_id: examId },
        include: [
            {
                model: Question,
                as: "question",
                include: [
                    {
                        model: QuestionOption,
                        as: "options",
                        attributes: ["id", "option_letter", "option_text", "is_correct"]
                    }
                ]
            }
        ],
        order: [["question_number", "ASC"]]
    });
};

const aplicarNumExame = async (exam, passeiId) => {
    const resultado = {
        id: exam.id,
        titulo: exam.title,
        ano: exam.year,
        passei: passeiId,
        questoes: 0,
        escritas: 0,
        ja_correctas: 0,
        sem_resposta_no_guia: 0,
        sem_emparelhamento: 0,
        ambiguas: 0,
        publicacao: null,
        erro: null
    };

    const detail = await fetchJson(`${API}/exames/${passeiId}`);
    const perguntas = Array.isArray(detail.perguntas) ? detail.perguntas : [];

    if (!perguntas.length) {
        resultado.erro = "detalhe do Passei sem questões";
        return resultado;
    }

    const answers = parseGuide(await fetchGuideText(passeiId));

    if (!answers.size) {
        resultado.erro = "guia não trouxe respostas legíveis";
        return resultado;
    }

    const locais = await carregarQuestoes(exam.id);
    resultado.questoes = locais.length;

    if (!locais.length) {
        resultado.erro = "exame local sem questões";
        return resultado;
    }

    const pares = emparelhar(perguntas, locais);

    for (const local of locais) {
        const pergunta = pares.get(local.question_number);

        if (!pergunta) {
            resultado.sem_emparelhamento += 1;
            continue;
        }

        const letra = answers.get(Number(pergunta.numero));

        if (!letra) {
            resultado.sem_resposta_no_guia += 1;
            continue;
        }

        const opcoes = (local.question?.options || []).filter(
            (opcao) => String(opcao.option_text || "").trim()
        );

        if (opcoes.length < 2) {
            resultado.sem_resposta_no_guia += 1;
            continue;
        }

        const actuais = opcoes.filter((opcao) => opcao.is_correct === true);

        if (actuais.length === 1 && !FORCE) {
            resultado.ja_correctas += 1;
            continue;
        }

        // A letra do guia pode não coincidir com a letra local
        // (extrações antigas). Nesse caso procura-se a
        // alternativa com o mesmo texto.
        let certa = opcoes.find(
            (opcao) => String(opcao.option_letter || "").toUpperCase() === letra
        );

        if (!certa) {
            const textoGuia = normalize(pergunta.opcoes?.[letra]);
            if (textoGuia) {
                const candidatas = opcoes.filter(
                    (opcao) => normalize(opcao.option_text) === textoGuia
                );
                if (candidatas.length === 1) certa = candidatas[0];
            }
        }

        if (!certa) {
            resultado.ambiguas += 1;
            continue;
        }

        resultado.escritas += 1;

        if (!APPLY) continue;

        await QuestionOption.update(
            { is_correct: false },
            { where: { question_id: local.question.id } }
        );

        await QuestionOption.update(
            { is_correct: true },
            { where: { id: certa.id } }
        );
    }

    if (APPLY && resultado.escritas > 0) {
        try {
            await ExamService.publish(exam.id);
            resultado.publicacao = "publicado";
        } catch (error) {
            resultado.publicacao = `falhou: ${error.message}`;
        }
    }

    return resultado;
};

// ---------------------------------------------
// EXECUÇÃO
// ---------------------------------------------

const main = async () => {
    const mapa = lerMapa();

    let ids = Object.keys(mapa).map(Number);

    if (ONLY_EXAM) ids = ids.filter((id) => id === ONLY_EXAM);
    if (LIMIT > 0) ids = ids.slice(0, LIMIT);

    rule();
    console.log("GABARITOS OFICIAIS DO PASSEI! → EXAMES LOCAIS");
    rule();
    console.log("Base   :", DATABASE || "(do .env)");
    console.log("Modo   :", APPLY ? "A APLICAR" : "simulação (--apply para gravar)");
    console.log("Token  :", TOKEN ? "presente" : "EM FALTA (PASSEI_TOKEN)");
    console.log("Exames :", ids.length, "de", Object.keys(mapa).length, "no mapa");
    console.log("");

    if (!ids.length) {
        console.log("Nada para fazer.");
        return { resultados: [] };
    }

    const resultados = [];

    for (const id of ids) {
        const exam = await Exam.findByPk(id, {
            attributes: ["id", "title", "year", "status"]
        });

        if (!exam) {
            resultados.push({ id, erro: "exame não existe nesta base" });
            continue;
        }

        try {
            const resultado = await aplicarNumExame(exam, mapa[id]);
            resultados.push(resultado);

            const resumo = [
                `#${resultado.id}`,
                `${resultado.ano || "----"}`,
                `questões ${resultado.questoes}`,
                `gravadas ${resultado.escritas}`,
                resultado.ja_correctas ? `já certas ${resultado.ja_correctas}` : null,
                resultado.sem_resposta_no_guia
                    ? `sem resposta ${resultado.sem_resposta_no_guia}`
                    : null,
                resultado.sem_emparelhamento
                    ? `sem par ${resultado.sem_emparelhamento}`
                    : null,
                resultado.ambiguas ? `ambíguas ${resultado.ambiguas}` : null,
                resultado.publicacao
            ].filter(Boolean).join(" · ");

            console.log(`${resultado.erro ? "ERRO" : "ok  "} ${resumo}`);
            if (resultado.erro) console.log(`      ${resultado.erro} · ${resultado.titulo}`);
        } catch (error) {
            resultados.push({ id, erro: error.message });
            console.log(`ERRO #${id} · ${error.message}`);
        }

        await sleep(200);
    }

    // ---------------------------------------------
    // RESUMO
    // ---------------------------------------------

    rule("-");
    console.log("RESUMO");
    rule("-");

    const comErro = resultados.filter((item) => item.erro);
    const aplicados = resultados.filter((item) => !item.erro);
    const publicados = aplicados.filter((item) => item.publicacao === "publicado");

    console.log("Exames tratados     :", resultados.length);
    console.log("Com gabarito gravado:", aplicados.filter((item) => item.escritas > 0).length);
    console.log("Questões gravadas   :", aplicados.reduce((s, i) => s + (i.escritas || 0), 0));
    console.log("Publicados agora    :", publicados.length);
    console.log("Com erro            :", comErro.length);

    if (comErro.length) {
        console.log("");
        console.log("Falhas:");
        for (const item of comErro.slice(0, 20)) {
            console.log(`  #${item.id} · ${item.erro}`);
        }
        if (comErro.length > 20) console.log(`  … e mais ${comErro.length - 20}`);
    }

    fs.writeFileSync(REPORT_FILE, JSON.stringify({
        data: new Date().toISOString(),
        base: DATABASE || null,
        modo: APPLY ? "apply" : "dry-run",
        resultados
    }, null, 2));

    console.log("");
    console.log("Relatório gravado em:", path.relative(process.cwd(), REPORT_FILE));
    rule();

    return { resultados };
};

try {
    const { resultados } = await main();
    await sequelize.close();
    process.exit(resultados.some((item) => item.erro) ? 2 : 0);
} catch (error) {
    console.error("");
    console.error("FALHOU:", error.message);
    await sequelize.close().catch(() => {});
    process.exit(1);
}
