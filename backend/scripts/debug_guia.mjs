import "dotenv/config";
import PdfExtractionService from "../src/services/pdfExtractionService.js";
const file = process.argv[2];
const { text } = await PdfExtractionService.readPdf(file);
const blocks = new Map(); let cur=null, buf=[];
const flush=()=>{ if(cur){ blocks.set(cur, ((blocks.get(cur)||"")+"\n"+buf.join("\n")).trim()); } buf=[]; };
for (const line of text.split("\n")) {
  const t=line.trim();
  const m=t.match(/^(\d{1,3})\.(?:\s|$)/);
  if (m && Number(m[1])>=1 && Number(m[1])<=120){ flush(); cur=Number(m[1]); buf.push(t.replace(/^(\d{1,3})\.(?:\s|$)/,"")); continue; }
  if(cur) buf.push(line);
}
flush();
const answered=new Set();
for (const [n,b] of blocks){ if (/([A-E])\)[\s\S]{0,500}?\[CORRECTA\]/i.test(b)||/\[CORRECTA\][\s\S]{0,80}?([A-E])\)/i.test(b)) answered.add(n); }
for (const [n,b] of blocks){ if(!answered.has(n)){ console.log(`--- Q${n} ---`); console.log(b.slice(0,700)); } }
console.log("blocks:", blocks.size, "answered:", answered.size, "keys:", [...blocks.keys()].join(","));
