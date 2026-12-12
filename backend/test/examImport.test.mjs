import test from "node:test";
import assert from "node:assert/strict";
import reader from "../src/services/pdfExtractionService.js";

const question = n => [
    n + ". Qual é a unidade de carga eléctrica?",
    "A. 1 Coulomb.",
    "B. 1 Faraday.",
    "C. Volt",
    "D. Ampere",
    "E. Outra unidade"
].join("\n");

test("texto legível sem capa nem total dispensa OCR", () => {
    const text = [question(1), question(2), question(3)].join("\n");
    const reading = reader.inspectExam({ text });
    assert.equal(reading.count, 3);
    assert.equal(reading.needsOcr, false);
    assert.equal(reading.error, undefined);
    const options = reader.extractQuestions(text)[2].options;
    assert.equal(options.length, 5);
    assert.equal(options[0].option_text, "1 Coulomb.");
    assert.equal(options[1].option_text, "1 Faraday.");
});

test("um rodapé repetido e uma camada de texto corrompida exigem OCR", () => {
    for (const text of ["", "Rodapé do documento\n".repeat(10),
        "ruído ".repeat(1200) + "\n" + question(1)]) {
        assert.equal(reader.inspectExam({ text }).needsOcr, true);
    }
});

test("a segunda leitura respeita a contagem e as alternativas da capa original", () => {
    const cover = { totalQuestions: 2, head: "Alternativas por questão: | 5" };
    const text = question(1) + "\n" + question(2);
    assert.match(reader.inspectExam({ text: question(1) }, cover).error, /capa indica 2/);
    assert.match(reader.inspectExam({
        text: text.replace("E. Outra unidade", "")
    }, cover).error, /Alternativas incompletas/);
    assert.equal(reader.inspectExam({ text }, cover).error, undefined);
});

test("um salto explícito não desloca a numeração da prova", () => {
    const text = [question(41), "42. PASSE PARA A PERGUNTA SEGUINTE.", question(43)].join("\n");
    const reading = reader.inspectExam({ text, totalQuestions: 3 });
    assert.equal(reading.error, undefined);
    assert.equal(reading.warning, null);
    assert.deepEqual(reader.extractQuestions(text).map(q => q.question_number), [41, 43]);
});

test("reconhece referências em E e preserva as alternativas na mesma linha", () => {
    const text = "1. Que expressões representam estas funções?\n" +
        "A. (a) B. (b) C. (c) D. (d)\nE. d) e (c)";
    assert.deepEqual(reader.extractQuestions(text)[0].options.map(o => o.option_text),
        ["(a)", "(b)", "(c)", "(d)", "d) e (c)"]);
});

test("preserva números de fórmulas, exemplos e alternativas sem espaço", () => {
    const text = [
        "Química",
        "1. Analise os seguintes exemplos:",
        "1. Água e leite",
        "2. O composto CH",
        "4",
        "(g) e o gás resultante de uma reacção.",
        "A. 10 B. 20 C. 30 D. 40 E.1000 mL",
        "2. Indique as afirmações correctas.",
        "A. (a) B. (b) C. (c) D. (d) E. d) e (c)"
    ].join("\n");
    const questions = reader.extractQuestions(text);
    assert.deepEqual(questions.map(q => q.question_number), [1, 2]);
    assert.match(questions[0].statement, /1\. Água e leite 2\. O composto CH4/);
    assert.equal(questions[0].options[4].option_text, "1000 mL");
    assert.equal(questions[1].options[4].option_text, "d) e (c)");
});

test("um número isolado depois da última opção pode iniciar uma questão", () => {
    const text = "Química\n" + question(1).replace("Outra unidade", "CO") +
        "\n" + question(2).replace("2. ", "2\n");
    const questions = reader.extractQuestions(text);
    assert.equal(questions.length, 2);
    assert.equal(questions[0].options[4].option_text, "CO");
});

test("avisa sobre saltos no texto e bloqueia falhas de numeração após OCR", () => {
    const text = [question(1), question(3)].join("\n");
    assert.match(reader.inspectExam({ text }).warning, /saltos/);
    assert.match(reader.inspectExam({ text }, { text: "" }).error, /Numeração incompleta/);
});
