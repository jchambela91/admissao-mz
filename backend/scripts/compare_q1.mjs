import "dotenv/config";
import PdfExtractionService from "../src/services/pdfExtractionService.js";
import { sequelize, ExamQuestion, Question } from "../src/models/index.js";
const { text } = await PdfExtractionService.readPdf("D:/Admissao MZ/Exames/Exames UPLOAD CANDIDO 23.10.2026/FISICA/2025 - 2013/BROCHURA-FISICA-RESOLUCAO-2.pdf");
const lines=text.split("\n");
const heads=[];
for(let i=0;i<lines.length;i++){const m=lines[i].match(/^Resolu[çc][ãa]odoExamedeAdmiss[ãa]ode(20\d{2})(?:[–-](I{1,3}))?$/); if(m) heads.push({i,name:m[1]+(m[2]?"-"+m[2]:"")});}
const secFirst=new Map();
for(let h=0;h<heads.length;h++){
 const {i,name}=heads[h]; if(secFirst.has(name)) continue;
 const end=heads[h+1]?.i??lines.length; const sec=lines.slice(i+1,end);
 const idx=sec.findIndex(l=>/^\d{1,3}\.\s*$/.test(l.trim()));
 if(idx>=0) secFirst.set(name, sec.slice(idx,idx+12).join(" ").replace(/\s+/g," ").slice(0,250));
}
for (const [eid,sec] of [[141,"2022-I"],[142,"2022-II"],[148,"2024-I"],[159,"2024-II"],[149,"2025-I"],[150,"2025-II"],[158,"2023-II"],[160,"2023-I"]]) {
 const l=await ExamQuestion.findOne({where:{exam_id:eid,question_number:1}});
 const q=await Question.findByPk(l.question_id);
 console.log(`\n## exam ${eid} (${sec}) DB: ${q.statement.replace(/\s+/g," ").slice(0,180)}`);
 console.log(`   SEC: ${secFirst.get(sec)?.slice(0,250)}`);
}
await sequelize.close();
