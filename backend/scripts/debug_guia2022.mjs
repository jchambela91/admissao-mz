import "dotenv/config";
import PdfExtractionService from "../src/services/pdfExtractionService.js";
const { text } = await PdfExtractionService.readPdf(process.argv[2]);
const blocks = new Map(); let cur=null, buf=[];
const flush=()=>{ if(cur){ blocks.set(cur, ((blocks.get(cur)||"")+"\n"+buf.join("\n")).trim()); } buf=[]; };
for (const line of text.split("\n")) {
  const t=line.trim();
  const m=t.match(/^(\d{1,3})\.(?:\s|$)/);
  if (m && Number(m[1])>=1 && Number(m[1])<=120){ flush(); cur=Number(m[1]); buf.push(t.replace(/^(\d{1,3})\.(?:\s|$)/,"")); continue; }
  if(cur) buf.push(line);
}
flush();
console.log("blocks", blocks.size, [...blocks.keys()].join(","));
for (const [n,b] of blocks) {
  const m = b.match(/Resposta\s+Correta\s*:\s*([A-E])\b/i) || b.match(/^\s*([A-E])\.\s/m) || b.match(/op[çc][ãa]o\s+([A-E])\)/i);
  if (!m) { console.log(`--- Q${n} (${b.length}) ---`); console.log(JSON.stringify(b.slice(0,700))); }
}
