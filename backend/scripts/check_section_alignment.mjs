import "dotenv/config";
import PdfExtractionService from "../src/services/pdfExtractionService.js";
import { sequelize, Exam, ExamQuestion, Question } from "../src/models/index.js";

const { text } = await PdfExtractionService.readPdf("D:/Admissao MZ/Exames/Exames UPLOAD CANDIDO 23.10.2026/FISICA/2025 - 2013/BROCHURA-FISICA-RESOLUCAO-2.pdf");
const lines = text.split("\n");
const heads = [];
for (let i = 0; i < lines.length; i++) {
  const m = lines[i].match(/^Resolu[çc][ãa]odoExamedeAdmiss[ãa]ode(20\d{2})(?:[–-](I{1,3}))?$/);
  if (m) heads.push({ i, name: m[1] + (m[2] ? "-" + m[2] : "") });
}
const sections = new Map();
for (let h = 0; h < heads.length; h++) {
  const { i, name } = heads[h];
  if (sections.has(name)) continue;
  const end = heads.find((x, idx) => idx > h && x.i > i && !x.name.includes("TOC"))?.i ?? lines.length;
  const content = lines.slice(i + 1, end).join("\n");
  if (!content.includes("Sol.")) continue;
  sections.set(name.replace("-I","-I").replace("-II","-II"), content);
}
const norm = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const toks = (s) => new Set(norm(s).split(" ").filter(w=>w.length>3));
const sim = (a,b) => { const A=toks(a), B=toks(b); if(!A.size||!B.size) return 0; let o=0; for(const w of A) if(B.has(w)) o++; return o/Math.max(A.size,B.size); };

// first question of each section
const firstQ = new Map();
for (const [name, content] of sections) {
  const idx = content.search(/^\d{1,3}\.\s/m);
  if (idx >= 0) firstQ.set(name, content.slice(idx, idx+500));
}

const entries = [[453,"2013"],[434,"2014"],[405,"2016"],[125,"2018"],[126,"2019"],[127,"2020"],[122,"2021-I"],[123,"2021-II"],[141,"2022-I"],[142,"2022-II"],[158,"2023-I"],[160,"2023-II"],[148,"2024-I"],[159,"2024-II"],[149,"2025-I"],[150,"2025-II"]];
for (const [examId, mapped] of entries) {
  const l = await ExamQuestion.findOne({ where: { exam_id: examId, question_number: 1 } });
  if (!l) { console.log(examId, "sem Q1"); continue; }
  const q = await Question.findByPk(l.question_id);
  const scores = [...firstQ.entries()].map(([name, txt]) => ({ name, s: sim(q.statement, txt) })).sort((a,b)=>b.s-a.s);
  console.log(`${examId} mapped=${mapped} best=${scores[0].name}(${scores[0].s.toFixed(2)}) mappedScore=${(scores.find(x=>x.name===mapped)?.s||0).toFixed(2)} | ${scores.slice(0,3).map(x=>`${x.name}:${x.s.toFixed(2)}`).join(" ")}`);
}
await sequelize.close();
