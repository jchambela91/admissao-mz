import { test } from "node:test";
import assert from "node:assert/strict";
import { answerSaves } from "../src/utils/answerSaves.js";
import { detectAlternativeGroups, detectQuestionAnchors, buildDocumentTargets } from "../src/utils/pdfAlternatives.js";

const point = (str,x,y) => ({ str, transform: [10,0,0,10,x,y] });
const viewport = { width:600, height:850, scale:1 };
const util = { transform: (_,m) => m };
function page(items, scaleFactor = 1, pageNumber = 1) {
    return { pageNumber, pageWidth:600*scaleFactor, pageHeight:850*scaleFactor, scaleFactor,
        groups:detectAlternativeGroups(items,viewport,util), anchors:detectQuestionAnchors(items,viewport,util) };
}
const record = n => ({ id:n+100, question_number:String(n), question:{
    options:[..."EDCBA"].map((option_letter,j)=>({id:1000+n*5+j, option_letter})) } });
const original = (n, y) => [
    point(n+".", 20, y), point("A. primeira",66,y+11), point("B. segunda",205,y+11),
    point("C. terceira",405,y+11), point("D. quarta",66,y+22), point("E. quinta",205,y+22)
];

test("segundo caderno, instruções, duas linhas e cinco áreas disjuntas em três larguras", () => {
    const questions = Array.from({length:40}, (_,i)=>record(i+1));
    const items = [point("INSTRUÇÕES",250,80),point("1. Preencha as suas respostas",20,100),
        point("2. Na folha de respostas, assinale",20,111),point("3. A máquina de leitura óptica",20,122),
        ...[41,42,43,44,45].flatMap((n,i)=>original(n,200+i*36))];
    for (const zoom of [.55,1,1.8]) {
        const [out] = buildDocumentTargets({pages:[page(items,zoom)],questions});
        assert.equal(out.offset,40);
        assert.equal(out.targets.length,25);
        for (const t of out.targets) {
            assert.equal(t.questionIndex,t.questionNumber-41);
            assert.equal(t.questionId,t.questionNumber+60);
            assert.equal(t.option.option_letter,t.letter);
            assert.ok(t.width>0 && t.height>0 && t.x>=0 && t.y>=0);
            assert.ok(t.x+t.width<=600*zoom && t.y+t.height<=850*zoom);
            for(const u of out.targets) if(t!==u) assert.ok(
                Math.min(t.x+t.width,u.x+u.width)-Math.max(t.x,u.x)<.001 ||
                Math.min(t.y+t.height,u.y+u.height)-Math.max(t.y,u.y)<.001);
        }
    }
});
test("ordem da API, questão em falta e letra em falta não deslocam respostas",()=>{
    const p = page([...original(1,10).filter(i=>!i.str.startsWith("B.")),...original(2,55),...original(3,90)]);
    const [out] = buildDocumentTargets({pages:[p],questions:[record(3),record(1)]});
    assert.equal(out.offset,0);
    assert.deepEqual(out.targets.filter(t=>t.questionIndex===1).map(t=>t.letter),[..."ACDE"]);
    assert.ok(out.targets.filter(t=>t.questionIndex===0).every(t=>t.questionNumber===3));
    assert.equal(out.targets.length,9);
});
test("página seguinte completa a pergunta e não troca a primeira resposta",()=>{
    const a=page([point("48.",25,830)]);
    const b=page([...original(48,0).slice(1),...original(49,80)],1,2);
    const out=buildDocumentTargets({pages:[a,b],questions:[record(48),record(49)]});
    assert.equal(out[0].positions[0].questionNumber,48);
    assert.equal(out[1].targets.filter(t=>t.questionId===148).length,5);
    assert.equal(out[1].targets[5].questionId,149);
});
test("a pesquisa invisível dá a página, sem botões desalinhados sobre o papel",()=>{
    const a = {...page(original(17,200)),indexOnly:true};
    const [p, scan]=buildDocumentTargets({pages:[a,page([],1,2)],questions:[record(17)]});
    assert.equal(p.targets.length+scan.targets.length,0);
    assert.equal(p.positions[0].questionNumber,17);
});
test("números repetidos ou isolados não dão origem a palpites",()=>{
    const p=page([...original(41,15),...original(42,70),...original(41,120)]);
    assert.deepEqual(buildDocumentTargets({pages:[p],questions:[record(41)]})[0].targets,[]);
    assert.deepEqual(buildDocumentTargets({pages:[p],questions:[record(1),record(2)]})[0].targets,[]);
});
test("a última resposta prevalece mesmo quando dois guardados falham",async()=>{
    const saves=answerSaves(), order=[], errors=[];
    const send=async letter=>{order.push(letter);if(["B","C"].includes(letter))throw Error("falha")};
    const fail=(_,saved)=>errors.push(saved);
    saves.save(1,null,"A",send,fail);
    saves.save(1,"A","B",send,fail);
    saves.save(1,"B","C",send,fail);
    saves.save(2,null,"D",send,fail);
    assert.equal(saves.size,2);
    await saves.flush();
    assert.deepEqual(order,["A","D","B","C"]);
    assert.deepEqual(errors,["A"]);
    assert.equal(saves.size,0);
});
