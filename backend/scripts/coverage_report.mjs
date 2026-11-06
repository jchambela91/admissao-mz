import "dotenv/config";
import { sequelize, Exam, ExamDocument, ExamQuestion, Question, QuestionOption } from "../src/models/index.js";

const ids = [531,521,517,511,502,469,484,453,434,405,141,142,158,160,148,159,149,150,529,519,507,448,431,389,364,345,317,303,279,254,221,199,171,530,526,518,513,503,457,441,410,380,363,340,314,298,273,274,216,214,190,520,514,506,497,443,428,388,367,343,319,301,252,250,195,196,169,528,524,515,508,444,365,344,315,302,277,253,219,198];
let totalQ=0, answered=0, full=0, partial=0, none=0;
const gaps=[];
for(const id of ids){
 const e=await Exam.findByPk(id);
 const links=await ExamQuestion.findAll({where:{exam_id:id},include:[{model:Question,as:"question",include:[{model:QuestionOption,as:"options"}]}]});
 let one=0;
 for(const l of links){ if((l.question?.options||[]).filter(o=>o.is_correct).length===1) one++; }
 totalQ+=links.length; answered+=one;
 if(one===links.length && links.length>0) full++; else if(one>0) partial++; else { none++; gaps.push(e.title); }
}
console.log(`exames=${ids.length} questões=${totalQ} com gabarito=${answered} (${(answered/totalQ*100).toFixed(1)}%)`);
console.log(`100% respondidos=${full} | parciais=${partial} | sem resposta=${none}`);
console.log("sem resposta:", gaps.join(" | "));
await sequelize.close();
